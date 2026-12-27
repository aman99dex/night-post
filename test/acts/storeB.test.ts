import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { check } from '../check.ts'; import { play } from '../../src/sim/run.ts';
import { storeB } from '../../src/sim/acts/storeB.ts';
check(storeB);
for (const n of storeB) for (const f of readdirSync('solutions/alt').filter(f => f.startsWith(n.id + '.'))) test(`${f}: another honest way also wins`, () => { for (const s of [1, 4, 12]) for (const w of [0, 1, 2]) { const r = play(n, w, s, readFileSync('solutions/alt/' + f, 'utf8')); assert.ok(r.ok, `wave ${w} seed ${s}: ${JSON.stringify(r)}`) } });
