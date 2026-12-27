import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { play, Run, HIDDEN, type Night, type Panel } from '../src/sim/run.ts';
const code = (f: string) => readFileSync(`solutions/${f}.py`, 'utf8');
export const weak = (id: string) => readdirSync('solutions/weak').filter(f => f.startsWith(id + '.')).map(f => 'weak/' + f.slice(0, -3));
const text = (n: Night) => JSON.stringify([n.title, n.job, n.brief, n.calls, n.start, n.sizes, n.hints, n.card, n.found, n.words]);
const small = (p: Panel) => p.kind === 'grid' ? p.v.length <= 1200 : p.kind === 'graph' ? p.nodes.length <= 60 && p.edges.length <= 200 && p.nodes.every(n => n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1) : p.v.length <= 80;
/** Everything that must be true of every night in an act. */
export function check(nights: Night[]) {
  test('the act has nights', { skip: !nights.length }, () => assert.equal(new Set(nights.map(n => n.id)).size, nights.length));
  for (const n of nights) {
    test(`${n.id}: the good solution wins every wave on every seed`, () => { let sum = 0; for (const s of [1, ...HIDDEN, 21, 22, 23]) for (const w of [0, 1, 2]) { const t = process.cpuUsage(), r = play(n, w, s, code(n.id)); assert.ok(r.ok, `wave ${w} seed ${s}: ${JSON.stringify(r)}`); const c = process.cpuUsage(t); assert.ok(c.user + c.system < 4e6, 'too slow to simulate') /* processor time, so that a busy computer does not fail it */; if (w === 2 && HIDDEN.includes(s)) sum += r.busy } const par = Math.round(sum / HIDDEN.length); assert.equal(n.par, par, `par should be ${par}`) });
    // Later waves may stop a program on purpose, such as a full bench. A mistake in our own code is never allowed.
    test(`${n.id}: the starting code runs but loses`, () => { for (const w of [0, 1, 2]) { const r = play(n, w, 1, n.start); assert.ok(w < 2 || !r.ok); assert.ok(!(w ? /^(Syntax|Type|Name|Attribute|Indentation|Import)Error/ : /Error/).test(r.why), r.why) } });
    test(`${n.id}: shortcuts cannot win`, () => { const f = weak(n.id); assert.ok(f.length >= 2 || n.id === 'first-light' || n.id === 'forty-villages' || n.id === 'rush-post', 'needs at least two weak solutions'); for (const x of f) assert.ok([1, ...HIDDEN].some(s => !play(n, 2, s, code(x)).ok), x + ' wins') });
    test(`${n.id}: same result at any playback speed`, () => { for (const f of [n.id, 'start', ...weak(n.id)]) { const c = f === 'start' ? n.start : code(f), go = (dt: number, mx: number) => { const r = new Run(n, 1, 1, c); let t = 0; while (!r.step(t += dt, mx)); return [r.res, r.ev.length] }; assert.deepEqual(go(7, 200), go(1e9, 1e7), f) } });
    test(`${n.id}: every documented call exists`, () => { const r = new Run(n, 0, 1, ''); for (const c of n.calls) { const name = c[0].split(/[ (.]/)[0]; if (c[1] !== 'you write this' && c[0].startsWith('import') === false && !c[1].startsWith('part of')) assert.ok(r.vm.natives[name] !== undefined, c[0]) } });
    test(`${n.id}: the board stays small and plain`, () => { const r = new Run(n, 2, 1, code(n.id)); let t = 0; for (let i = 0; i < 40 && !r.over; i++) { r.step(t += r.dawn / 60, 1e6); const v = n.view?.(r) ?? []; assert.ok(v.length <= 3); for (const p of v) assert.ok(small(p), p.label); structuredClone(v) } });
    test(`${n.id}: the text is finished and plain`, () => { assert.ok(n.hints.length >= 3 && n.hints.length <= 5); assert.equal(n.need.length, 3); assert.equal(n.sizes.length, 3); assert.ok(n.brief.length <= 4 && n.found.length); for (const k of Object.values(n.card).slice(0, 5)) assert.ok(k); assert.doesNotMatch(text(n), /TODO|lorem|delve|seamless|robust|leverage/i); assert.ok(existsSync(`solutions/${n.id}.py`)) });
  }
}
