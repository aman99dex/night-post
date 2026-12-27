// The workshop inside the game's window: the page asks, this answers. Vite runs it on the player's own computer (see vite.config.ts).
// It starts programs, so it only listens to the game's own page: never to another website, never to another computer.
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TRACKS, check, exercises, lay, mineOf, missing, readProgress, reset, saveProgress, stopAll, type Exercise } from './run.ts';

const read = (file: string) => fs.readFileSync(file, 'utf8').replaceAll('\r', '');
const LIMIT = 1_000_000;

/** Why this request is refused, or ''. */
export function refuse(req: IncomingMessage): string {
  const host = req.headers.host ?? '', site = req.headers['sec-fetch-site'];
  if (!/^(127\.|::1$|::ffff:127\.)/.test(req.socket.remoteAddress ?? '')) return 'Only this computer may use the workshop.';
  // A foreign name that points at this computer (DNS rebinding) is stopped here.
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return 'Unknown host.';
  if (site && site !== 'same-origin' && site !== 'none') return 'Only the game itself may use the workshop.';
  if (req.method === 'POST' && (req.headers.origin !== `http://${host}` || !/^application\/json/.test(req.headers['content-type'] ?? ''))) return 'Only the game itself may use the workshop.';
  return '';
}

async function body(req: IncomingMessage): Promise<any> {
  const parts: Buffer[] = [];
  let size = 0;
  // Too much is read to its end and forgotten: hanging up half way would hide the reason from the page.
  for await (const b of req) if ((size += b.length) <= LIMIT) parts.push(b);
  if (size > LIMIT) throw new Error('That file is too big.');
  return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
}

const answer = (ex: Exercise) => read(path.join(ex.solution, ex.task));
function list() {
  const p = readProgress();
  return { last: p.last, tracks: TRACKS.map(t => ({ id: t.id, title: t.title, missing: missing(t),
    jobs: exercises(t).map(e => ({ id: e.id, name: e.name, title: /^# (.*)/.exec(read(path.join(e.dir, 'task.md')))?.[1] ?? e.name, done: p.done.includes(e.id) })) })) };
}
function open(ex: Exercise) {
  lay(ex);
  const p = readProgress(), done = p.done.includes(ex.id);
  if (p.last !== ex.track.id) saveProgress({ ...p, last: ex.track.id });
  return { id: ex.id, file: ex.task, where: mineOf(ex), text: read(path.join(ex.dir, 'task.md')), code: read(mineOf(ex)),
    hints: read(path.join(ex.dir, 'hints.md')).split(/^---\s*$/m).map(h => h.trim()), done, answer: done ? answer(ex) : '' };
}
function write(ex: Exercise, code: unknown) {
  if (typeof code !== 'string') throw new Error('No code came with that.');
  lay(ex);
  fs.writeFileSync(mineOf(ex), code);
}

/** One check at a time: they share the processor, and some of them measure time. */
let queue: Promise<unknown> = Promise.resolve();
async function test(ex: Exercise) {
  const turn = queue.then(() => check(ex, mineOf(ex)));
  queue = turn.catch(() => { });
  const r = await turn;
  if (!r.ok) return r;
  const p = readProgress();
  if (!p.done.includes(ex.id)) saveProgress({ ...p, done: [...p.done, ex.id] });
  return { ...r, answer: answer(ex) };
}

export async function handle(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, data: unknown) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(data)); };
  const no = refuse(req);
  if (no) return send(403, { error: no });
  try {
    const url = new URL(req.url ?? '/', 'http://localhost'), what = url.pathname.replace(/^\//, ''), post = req.method === 'POST';
    if (!post && !what) return send(200, list());
    if (post && what === 'stop') { stopAll(); return send(200, {}); }
    const b = post ? await body(req) : { id: url.searchParams.get('id') };
    // Only names from our own list are used as paths.
    const ex = TRACKS.flatMap(exercises).find(e => e.id === b.id);
    if (!ex) return send(404, { error: 'There is no such job.' });
    if (!post && what === 'job') return send(200, open(ex));
    if (post && what === 'save') { write(ex, b.code); return send(200, {}); }
    if (post && what === 'check') { write(ex, b.code); return send(200, await test(ex)); }
    if (post && what === 'reset') { const old = reset(ex); return send(200, { ...open(ex), old: old && path.basename(old) }); }
    send(404, { error: 'Not found.' });
  } catch (e) { send(500, { error: (e as Error).message }); }
}
