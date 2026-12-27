import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { play, Run, HIDDEN } from '../src/sim/run.ts'; import { NIGHTS } from '../src/sim/nights.ts';
const code = (f: string) => readFileSync(`solutions/${f}.py`, 'utf8');
NIGHTS.forEach((n, i) => {
  test(`night ${i + 1} (${n.title}): the good solution wins every wave on every seed`, () => { let sum = 0; for (const s of [1, ...HIDDEN, 21, 22, 23]) for (const w of [0, 1, 2]) { const r = play(i, w, s, code(String(i + 1)), '', i); assert.ok(r.ok, `wave ${w} seed ${s}: ${JSON.stringify(r)}`); if (w === 2 && HIDDEN.includes(s)) sum += r.busy } const par = Math.round(sum / HIDDEN.length); assert.equal(n.par, par, `par should be ${par}`) });
  test(`night ${i + 1}: the starting code loses`, () => assert.ok(!play(i, 2, 1, n.start, '', i).ok));
  for (const f of readdirSync('solutions/weak').filter(f => +f[0] === i + 1)) test(`night ${i + 1}: shortcut ${f} cannot win the night`, () => assert.ok([1, ...HIDDEN].some(s => !play(i, 2, s, code('weak/' + f.slice(0, -3)), '', i).ok)));
  test(`night ${i + 1}: same result at any playback speed`, () => { const go = (dt: number, mx: number) => { const r = new Run(i, 1, 1, code(String(i + 1)), '', i); let t = 0; while (!r.step(t += dt, mx)); return [r.res, r.ev.length] }; assert.deepEqual(go(3, 50), go(1e6, 1e7)) });
  test(`night ${i + 1}: every documented call exists`, () => { const r = new Run(i, 0, 1, '', '', i); for (const c of n.calls) if (!/retry_delay|import/.test(c[0])) assert.ok(r.vm.natives[c[0].split('(')[0]] !== undefined, c[0]) });
});
