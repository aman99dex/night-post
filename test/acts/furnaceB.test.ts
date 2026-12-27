import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { check } from '../check.ts';
import { play, Run, HIDDEN } from '../../src/sim/run.ts';
import { furnaceB } from '../../src/sim/acts/furnaceB.ts';
check(furnaceB);
// A correct idea must win, however it is written. solutions/alt holds other correct programs for these nights.
for (const n of furnaceB) test(`${n.id}: other correct solutions win too`, () => { const f = readdirSync('solutions/alt').filter(f => f.startsWith(n.id + '.')); assert.ok(f.length); for (const x of f) for (const s of [1, ...HIDDEN]) for (const w of [0, 1, 2]) { const r = play(n, w, s, readFileSync('solutions/alt/' + x, 'utf8')); assert.ok(r.ok, `${x} wave ${w} seed ${s}: ${JSON.stringify(r)}`) } });
// The board is about 330 pixels wide inside. A longer label is cut, and the player cannot read why the night is lost.
for (const n of furnaceB) test(`${n.id}: every label fits on the board`, () => { for (const code of [n.start, readFileSync(`solutions/${n.id}.py`, 'utf8')]) { const r = new Run(n, 2, 1, code); let t = 0; for (let i = 0; i < 60 && !r.over; i++) { r.step(t += r.dawn / 60, 1e7); for (const p of n.view!(r)) assert.ok(p.label.length <= 50, p.label) } } });
