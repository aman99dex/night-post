// The workshop page's helper: does it check real code, keep the player's files, and refuse everybody but the game itself?
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import type { AddressInfo } from 'node:net';
const MINE = fs.mkdtempSync(path.join(os.tmpdir(), 'np-mine-')); process.env.WORKSHOP_MINE = MINE;
const { handle } = await import('../workshop/api.ts'), { TRACKS, exercises } = await import('../workshop/run.ts'), { md } = await import('../src/ui/md.ts');
const server = http.createServer(handle); await new Promise<void>(r => server.listen(0, '127.0.0.1', r)); const port = (server.address() as AddressInfo).port, home = `http://localhost:${port}`;
after(() => { server.close(); fs.rmSync(MINE, { recursive: true, force: true }) });
/** Plain http, because fetch does not let a test choose its Host. */
const call = (what: string, data?: object | string, headers: Record<string, string> = {}) => new Promise<{ status: number; body: any }>((ok, no) => {
  const q = http.request({ host: '127.0.0.1', port, path: what, method: data === undefined ? 'GET' : 'POST', headers: { host: `localhost:${port}`, ...data === undefined ? {} : { origin: home, 'content-type': 'application/json' }, ...headers } }, r => { let s = ''; r.on('data', d => s += d).on('end', () => ok({ status: r.statusCode!, body: JSON.parse(s) })) });
  q.on('error', no); q.end(typeof data === 'string' ? data : data && JSON.stringify(data));
});
const ID = 'python/00-hello', FILE = path.join(MINE, ID, 'task.py'), good = fs.readFileSync(new URL(`../solutions/workshop/${ID}/task.py`, import.meta.url), 'utf8');

test('refuses other websites, other names and plain forms, and writes nothing for them', async () => {
  const bad: [string, Record<string, string>][] = [['another website', { origin: 'https://evil.example' }], ['another local page', { origin: 'http://localhost:9999' }], ['no origin', { origin: '' }], ['a foreign name for this computer', { host: `evil.example:${port}`, origin: `http://evil.example:${port}` }], ['a plain form', { 'content-type': 'text/plain' }], ['the browser says cross-site', { 'sec-fetch-site': 'cross-site' }]];
  for (const [who, h] of bad) for (const what of ['/check', '/save', '/reset', '/stop']) assert.equal((await call(what, { id: ID, code: 'print(1)' }, h)).status, 403, `${who} ${what}`);
  assert.equal((await call('/', undefined, { 'sec-fetch-site': 'same-site' })).status, 403); assert.equal((await call('/', undefined, { host: 'evil.example' })).status, 403);
  assert.deepEqual(fs.readdirSync(MINE), []);
});
test('only takes jobs from its own list', async () => {
  for (const id of ['../../package.json', 'python/../rust/00-hello', '', undefined]) assert.equal((await call('/save', { id, code: 'x' })).status, 404);
  assert.equal((await call('/save', { id: ID })).status, 500); assert.equal((await call('/save', 'not json')).status, 500); assert.equal((await call('/save', { id: ID, code: 'x'.repeat(1_100_000) })).status, 500);
});
test('lists every track and job', async () => {
  const { body } = await call('/'); assert.deepEqual(body.tracks.map((t: any) => t.id), TRACKS.map(t => t.id));
  assert.equal(body.tracks.flatMap((t: any) => t.jobs).length, 155); assert.ok(body.tracks.every((t: any) => t.jobs.every((j: any) => j.title && !j.done)));
});
test('a job from start to finish: refused, passed, remembered, started again', async () => {
  const j = (await call(`/job?id=${ID}`)).body; assert.equal(j.file, 'task.py'); assert.equal(j.hints.length, 3); assert.equal(j.answer, '', 'the answer stays hidden until the job is done');
  const no = (await call('/check', { id: ID, code: j.code })).body; assert.equal(no.ok, false); assert.equal(no.answer, undefined);
  const yes = (await call('/check', { id: ID, code: good })).body; assert.equal(yes.ok, true, yes.out); assert.ok(yes.answer);
  assert.equal(fs.readFileSync(FILE, 'utf8'), good); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(MINE, 'progress.json'), 'utf8')), { last: 'python', done: [ID] });
  assert.equal((await call(`/job?id=${ID}`)).body.code, good.replaceAll('\r', ''));
  const again = (await call('/reset', { id: ID })).body; assert.equal(again.code, j.code); assert.equal(fs.readFileSync(path.join(path.dirname(FILE), again.old), 'utf8'), good); assert.equal(again.done, true);
});
test('a loop that never ends can be stopped', async () => {
  const t = Date.now(), run = call('/check', { id: ID, code: 'while True: pass' }); await new Promise(r => setTimeout(r, 1500)); await call('/stop', {}); assert.equal((await run).body.ok, false); assert.ok(Date.now() - t < 12_000);
});
test('every text of the workshop is shown without leftover marks', () => {
  for (const e of TRACKS.flatMap(exercises)) for (const f of ['task.md', 'hints.md']) for (const part of fs.readFileSync(path.join(e.dir, f), 'utf8').split(/^---\s*$/m)) {
    const html = md(part), bare = html.replace(/<pre>[^]*?<\/pre>|<code>[^]*?<\/code>/g, '').replace(/<[^>]+>/g, '\n'); assert.doesNotMatch(bare, /\*\*|`|^#+ |^\s*\||\]\(/m, `${e.id}/${f}`);
    for (const tag of ['p', 'ul', 'ol', 'li', 'pre', 'code', 'table', 'b', 'i', 'a']) assert.equal(html.split(new RegExp(`<${tag}[ >]`)).length, html.split(`</${tag}>`).length, `${e.id}/${f} <${tag}>`);
  }
  assert.equal(md('<img onerror=x> `a<b`'), '<p>&lt;img onerror=x&gt; <code>a&lt;b</code></p>'); assert.equal(md('- a\n- b\n  - c\n\nend'), '<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul><p>end</p>');
});
