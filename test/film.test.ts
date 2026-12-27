import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { play } from '../src/sim/run.ts'; import { film } from '../src/sim/film.ts'; import { ACTS, NIGHTS } from '../src/sim/nights.ts'; import { TOPICS } from '../src/sim/topics.ts';
// ponytail: the first and last night of each act, not all of them, to keep the suite fast
for (const a of ACTS) for (const x of new Set([a.nights[0], a.nights.at(-1)])) if (x) test(`film: ${x.id}`, () => {
  const f = film(x, fs.readFileSync(new URL(`../solutions/${x.id}.py`, import.meta.url), 'utf8')); assert.equal(f.before.res.ok, false); assert.equal(f.after.res.ok, true);
  for (const t of [f.before, f.after]) { assert.equal(t.shots.length, 150); assert.equal(t.shots.at(-1)!.good, t.res.good) } assert.ok(f.after.shots.at(-1)!.panels.length > 0);
});
test('every act says what it teaches', () => { for (const a of ACTS) assert.ok(TOPICS[a.key], a.key) });
test('a helper of the game cannot be called by the player', () => { const x = NIGHTS.find(n => n.driver && /\b_\w+\(/.test(n.driver))!, name = /\b(_\w+)\(/.exec(x.driver!)![1], r = play(x, 0, 1, `${name}()`); assert.match(r.why, /NameError/) });
