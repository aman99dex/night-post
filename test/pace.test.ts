import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { pace } from '../src/sim/pace.ts'; import { byId } from '../src/sim/nights.ts'; import { play } from '../src/sim/run.ts';
const code = (i: string) => fs.readFileSync(new URL(`../solutions/${i}.py`, import.meta.url), 'utf8');
test('no wave flashes by and none crawls', () => { for (const i of ['hold-it-there', 'the-power-cut', 'last-errand', 'the-fire']) for (const w of [0, 1, 2]) { const p = pace(byId(i)!, w, 1, code(i)), t = play(byId(i)!, w, 1, code(i)).now / p.rate; assert.ok(t > 4 && t < 45, `${i} wave ${w}: ${t} s`) } });
test('a long quiet end takes at most five seconds', () => { const x = byId('four-keys')!, p = pace(x, 1, 1, x.start); assert.ok((play(x, 1, 1, x.start).now - p.quiet) / p.tail < 5.01) });
