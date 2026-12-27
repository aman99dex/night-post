import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Book, Crate } from './book.ts';
import { look, need, pause, same, stop, within } from './kit.ts';
import { createCounter } from './task.ts';

const rows: Crate[] = [];
const book: Book = {
  async add(crate) {
    await pause(2);
    if (crate.label === 'cursed') throw new Error('book-db.internal:5432 refused password "herring"');
    rows.push(crate);
    return rows.length;
  },
  async get(id) { await pause(2); return rows[id - 1]; },
};
const server = createCounter(book);
await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
const port = (server.address() as AddressInfo).port;

let doing = 'the first request';
process.prependListener('uncaughtException', e => stop(`The whole server has stopped, and it was answering all other visitors too. It happened at: ${doing}`,
  `  ${e instanceof Error ? `${e.name}: ${e.message}` : look(e)}`, '  Nobody waits for the promise of your async function, so an error in it ends the process. Catch it in there, and give an answer.'));

type Answer = { status: number; headers: http.IncomingHttpHeaders; json: unknown; text: string };
type More = { body?: string | Buffer; type?: string | null; open?: boolean; late?: string };
/** Sends one request. `open`: the body is sent, but more seems to follow. `late`: more words for an answer that does not come. */
function ask(what: string, more: More = {}): Promise<Answer> {
  const [method, path] = what.split(' ');
  doing = what + (typeof more.body === 'string' && more.body.length < 80 ? ` with the body ${more.body}` : '');
  const answer = new Promise<Answer>((done, fail) => {
    const headers: http.OutgoingHttpHeaders = {};
    if (more.body !== undefined && more.type !== null) headers['content-type'] = more.type ?? 'application/json';
    const req = http.request({ host: '127.0.0.1', port, method, path, headers, agent: false }, res => {
      const parts: Buffer[] = [];
      res.on('data', (b: Buffer) => parts.push(b)).on('error', fail).on('end', () => {
        const text = Buffer.concat(parts).toString();
        let json: unknown;
        try { json = JSON.parse(text); } catch { /* looked at below */ }
        done({ status: res.statusCode ?? 0, headers: res.headers, json, text });
        req.destroy();
      });
    });
    req.on('error', fail);
    if (more.open) req.write(more.body ?? ''); else req.end(more.body);
  });
  return within(answer.catch((e: Error) => stop(`${doing}: the connection was cut before a full answer came (${e.message}).`,
    '  The answer goes back over the same connection. Whoever destroys the request or its socket cannot answer any more.')),
  4000, `${doing}: there was no answer within 4 seconds.`, ...(more.late ? ['  ' + more.late] : []));
}
/** An answer that says no: the right status, and a reason as JSON. */
async function refused(status: number, what: string, more: More, why: string): Promise<Answer> {
  const a = await ask(what, more);
  same(a.status, status, `The status of ${doing}`, `  ${why}`);
  const error = typeof a.json === 'object' && a.json !== null && 'error' in a.json ? a.json.error : undefined;
  need(typeof error === 'string' && error, `${doing}: a refusal should be JSON like {"error":"what is wrong"}. The body was ${look(a.text)}.`);
  need(a.headers['content-type']?.startsWith('application/json'), `${doing}: the header content-type of a refusal should be application/json.`);
  return a;
}
const json = JSON.stringify;

// ---- everything is fine ----
const made = await ask('POST /crates', { body: json({ label: 'salt', kilos: 40 }) });
same(made.status, 201, `The status of ${doing}`, '  201 means that something new exists now.');
same(made.json, { id: 1, label: 'salt', kilos: 40 }, `The answer to ${doing}`);
same(made.headers.location, '/crates/1', `The header location after ${doing}`, '  It tells where the new thing can be found.');
need(made.headers['content-type']?.startsWith('application/json'), 'The header content-type of the answer should be application/json.');
same((await ask('POST /crates', { body: json({ label: 'tea', kilos: 0.5 }), type: 'application/json; charset=utf-8' })).status, 201, `The status of ${doing} and the type "application/json; charset=utf-8"`);
const got = await ask('GET /crates/2');
same([got.status, got.json], [200, { id: 2, label: 'tea', kilos: 0.5 }], `The status and the body of ${doing}`);
same((await ask('GET /crates/2?from=lotte')).status, 200, `The status of ${doing}`, '  What stands behind the question mark does not belong to the path.');

// ---- bodies ----
await refused(400, 'POST /crates', { body: '{"label": "sal' }, 'This is not JSON. The visitor made the mistake, so the answer begins with 4. A 5 would mean that the house is on fire.');
for (const bad of [null, [], { label: '', kilos: 1 }, { label: 'salt' }, { label: 'salt', kilos: '40' }, { label: 'salt', kilos: 0 }])
  await refused(422, 'POST /crates', { body: json(bad) }, 'This is JSON, but not a crate: label is a text that is not empty, kilos is a number above 0. (422: I can read it, but I cannot use it.)');
same(rows.length, 2, 'The number of crates in the book after all the refused ones');
await ask('POST /crates', { body: json({ label: 'rope', kilos: 3, id: 99, admin: true }) });
same((await ask('GET /crates/3')).json, { id: 3, label: 'rope', kilos: 3 }, 'A crate that was sent with the extra fields id: 99 and admin: true',
  '  Whatever the visitor adds must not get into the book. Give the book a new object with label and kilos only.');
await refused(415, 'POST /crates', { body: json({ label: 'salt', kilos: 1 }), type: 'text/plain' }, 'The header says text/plain. Only application/json is accepted here.');
await refused(415, 'POST /crates', { body: json({ label: 'salt', kilos: 1 }), type: null }, 'The header content-type is missing.');

// ---- size: 64 KB are 65,536 bytes ----
same((await ask('POST /crates', { body: json({ label: 'a'.repeat(60_000), kilos: 1 }) })).status, 201, 'The status of POST /crates with a body of 60,000 bytes', '  Up to 65,536 bytes are allowed.');
const start = '{"kilos":1,"label":"', long = Buffer.from(start + 'ö'.repeat(40_000)).subarray(0, 65_537);
const tooLong = 'The body has 65,537 bytes so far, and the visitor is still sending. (These are only about 32,800 letters, because ö has two bytes.) Do not wait for the end. He may never stop.';
await refused(413, 'POST /crates', { body: long, open: true, late: tooLong }, tooLong);

// ---- paths and methods ----
for (const path of ['/crates/77', '/crates/abc', '/crates/1/2', '/crates/', '/crates/1.5', '/', '/ships', '//', '/%E0%A4%A'])
  await refused(404, `GET ${path}`, {}, 'There is nothing here.');
const wrong = await refused(405, 'DELETE /crates/1', {}, 'The path exists, but not for this method.');
same(wrong.headers.allow, 'GET', 'The header allow of DELETE /crates/1', '  With 405, this header tells which methods are possible.');
same((await refused(405, 'GET /crates', {}, 'The path exists, but not for this method.')).headers.allow, 'POST', 'The header allow of GET /crates');

// ---- the house has a problem ----
const secret = await refused(500, 'POST /crates', { body: json({ label: 'cursed', kilos: 1 }) }, 'The book has failed. That is not the mistake of the visitor.');
need(!/herring|5432|task\.ts/.test(secret.text), `The answer to the visitor is ${secret.text}. It shows the inside of the house, even a password. Write such things into your own log and say little outside.`);

// ---- somebody hangs up in the middle ----
doing = 'POST /crates from a visitor who hangs up in the middle of the body';
await new Promise<void>(done => {
  const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/crates', headers: { 'content-type': 'application/json' }, agent: false });
  req.on('error', () => {}).on('close', done);
  req.write('{"label":', () => setTimeout(() => req.destroy(), 20));
});
for (let i = 0, open = 1; open && i < 400; i++, await pause(5)) open = await new Promise<number>(done => server.getConnections((_, n) => done(n))); // now the server knows it
same((await ask('GET /crates/1')).status, 200, 'The status of GET /crates/1, after somebody else has hung up');

server.close();
server.closeAllConnections();
