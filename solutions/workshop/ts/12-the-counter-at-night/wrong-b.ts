import { createServer, type IncomingMessage, type OutgoingHttpHeaders, type Server } from 'node:http';
import type { Book, Crate } from './book.ts';

const MOST_BYTES = 65_536;

/** An error that the visitor may see. */
class Refusal extends Error {
  readonly status: number;
  readonly headers: OutgoingHttpHeaders;
  constructor(status: number, message: string, headers: OutgoingHttpHeaders = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

async function readBody(req: IncomingMessage): Promise<string> {
  const pieces: Buffer[] = [];
  let size = 0;
  for await (const piece of req) {
    size += piece.length;
    if (size > MOST_BYTES) req.destroy();
    if (size > MOST_BYTES) throw new Refusal(413, `at most ${MOST_BYTES} bytes`, { connection: 'close' });
    pieces.push(piece);
  }
  return Buffer.concat(pieces).toString();
}

function toCrate(text: string): Crate {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Refusal(400, 'the body is not JSON'); }
  if (typeof data !== 'object' || data === null) throw new Refusal(422, 'a crate is an object');
  const { label, kilos } = data as Record<string, unknown>;
  if (typeof label !== 'string' || !label) throw new Refusal(422, 'label must be a text that is not empty');
  if (typeof kilos !== 'number' || !(kilos > 0 && kilos < Infinity)) throw new Refusal(422, 'kilos must be a number above 0');
  return { label, kilos };
}

type Answer = { status: number; body: unknown; headers?: OutgoingHttpHeaders };

async function answer(req: IncomingMessage, book: Book): Promise<Answer> {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/crates') {
    if (req.method !== 'POST') throw new Refusal(405, 'only POST is possible here', { allow: 'POST' });
    const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') throw new Refusal(415, 'send application/json');
    const crate = toCrate(await readBody(req)), id = await book.add(crate);
    return { status: 201, body: { id, ...crate }, headers: { location: `/crates/${id}` } };
  }
  const id = /^\/crates\/(\d+)$/.exec(path)?.[1];
  if (id === undefined) throw new Refusal(404, 'there is nothing here');
  if (req.method !== 'GET') throw new Refusal(405, 'only GET is possible here', { allow: 'GET' });
  const crate = await book.get(Number(id));
  if (!crate) throw new Refusal(404, `there is no crate ${id}`);
  return { status: 200, body: { id: Number(id), ...crate } };
}

/** The counter of the harbour. It is not listening yet, the caller does that. */
export function createCounter(book: Book): Server {
  return createServer(async (req, res) => {
    let a: Answer;
    try {
      a = await answer(req, book);
    } catch (e) {
      // A real server writes every error that is not a Refusal into its own log here.
      a = e instanceof Refusal
        ? { status: e.status, body: { error: e.message }, headers: e.headers }
        : { status: 500, body: { error: 'something went wrong on our side' } };
    }
    res.writeHead(a.status, { ...a.headers, 'content-type': 'application/json' });
    res.end(JSON.stringify(a.body));
  });
}
