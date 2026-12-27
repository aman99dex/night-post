import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import type { Panel } from '../src/sim/run.ts';
registerHooks({ load: (url, ctx, next) => url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx) }); // Node cannot read CSS, and the maths does not need it
const { fmt, cut, wrap, fitCells, fitBars, fitGrid, span, share, plan, match, hold, crosses, describe } = await import('../src/ui/board.ts');
const cells = (n: number, x: any = 7): Panel => ({ kind: 'cells', label: 'Tray', v: Array(n).fill(x) }), bars = (n: number): Panel => ({ kind: 'bars', label: 'Depth', v: Array(n).fill(3) }), line: Panel = { kind: 'line', label: 'Late', v: [1, 2] };
const grid: Panel = { kind: 'grid', label: 'Land', w: 40, v: Array(1200).fill(1) }, graph: Panel = { kind: 'graph', label: 'Roads', nodes: [{ x: 0, y: 0, name: 'Quill', s: 2 }, { x: 1, y: 1, s: 3 }], edges: [{ a: 0, b: 1 }] };
const WIDE = [360, 300], PHONE = [179, 189];

test('numbers stay short', () => {
  for (const [n, s] of [[0, '0'], [-3, '-3'], [2.5, '2.5'], [1 / 3, '0.33'], [9999, '9999'], [12345, '12.3k'], [999999, '1M'], [-4.5e6, '-4.5M'], [1e9, '1B'], [NaN, '0'], [Infinity, '0']] as const) assert.equal(fmt(n), s);
  for (let e = -3; e < 300; e += .37) assert.ok(fmt(-(10 ** e)).length <= 8, fmt(-(10 ** e)));
  assert.equal(cut('Thistledown', 7), 'Thistl…'); assert.equal(cut('Quill', 5), 'Quill');
});
test('cells always fit the width, and the height down to the smallest size', () => {
  for (let n = 0; n <= 80; n++) for (const W of [159, 328]) for (const H of [30, 60, 176]) for (const [num, str] of [[1, 0], [6, 0], [1, 40], [3, 11]]) { const f = fitCells(n, num, str, W, H); assert.ok(f.per * (f.cw + f.gap) - f.gap <= W + .01, `${n} ${W}`); assert.ok(f.per * f.rows >= n); assert.ok(f.h <= H || f.tier === 10); assert.ok(!f.font || f.chars >= num) }
  assert.equal(fitCells(5, 2, 0, 328, 60).font, 13); assert.equal(fitCells(80, 6, 0, 328, 40).font, 0); assert.ok(fitCells(80, 3, 0, 328, 30).h <= 30);
  assert.equal(fitCells(5, 2, 0, 328, 60, 3).tier, 3, 'a held size is kept');
});
test('bars choose rows or columns and never pass the width', () => { assert.ok(fitBars(3, true, 328, 60).rows); assert.ok(!fitBars(3, false, 328, 60).rows); assert.ok(!fitBars(8, true, 328, 60).rows); for (let n = 0; n <= 80; n++) { const f = fitBars(n, false, 159, 50); assert.ok(n * f.slot <= 159.01 && f.bar > 0 && f.bar <= f.slot) } });
test('grids fit, also with a strange width', () => { const f = fitGrid(1200, 40, 328, 176); assert.ok(f.s * f.cols <= 328 && f.s * f.rows <= 176.01); assert.equal(fitGrid(3, 0, 328, 60).cols, 1); assert.ok(fitGrid(0, 5, 328, 60).s > 0) });
test('a scale holds zero, the limit and every value', () => { assert.deepEqual(span([]), [0, 1]); assert.deepEqual(span([0, 0]), [0, 1]); assert.deepEqual(span([-5, -2]), [-5, 0]); assert.deepEqual(span([-5, 12], 10), [-5, 12]); const [, hi] = span([1], undefined, 100); assert.ok(hi > 100); assert.deepEqual(span([NaN, 2]), [0, 2]) });
test('height is shared fairly', () => { assert.deepEqual(share([40, 50], [20, 20], 200), [40, 50]); const s = share([200, 60], [20, 20], 120); assert.ok(Math.abs(s[0] + s[1] - 120) < .01 && s[0] > s[1] && s[1] >= 20); assert.deepEqual(share([50, 50], [20, 20], 20), [10, 10]) });
test('every mix of panels stays inside the box without overlap', () => {
  const kinds = [cells(1), cells(80, 'Thistledown'), cells(0), bars(1), bars(80), grid, graph, line];
  for (const [W, H] of [WIDE, PHONE]) for (const a of kinds) for (const b of kinds) for (const c of kinds) for (const ps of [[a], [a, b], [a, b, c]]) { const p = plan(ps, W, H, [999, 999, 999]); assert.ok(p.h.length === ps.length || (H < 200 && p.h.length === 2)); assert.ok(p.total <= H + .01, `${p.total} of ${H}`); p.h.forEach((h, i) => { assert.ok(h >= 21); if (i) assert.ok(p.y[i] >= p.y[i - 1] + p.h[i - 1] + 20) }) }
  assert.equal(plan([cells(3), line, graph], 179, 110).h.length, 1, 'too short for three'); assert.equal(plan([cells(3)], 179, 20).total, 0); assert.equal(plan([], 360, 300).total, 0); assert.equal(plan([line], 0, 0).total, 0);
  assert.ok(plan([cells(5)], 360, 300).total < 90, 'only as tall as its content');
});
test('a moving queue is recognised', () => { assert.deepEqual(match([1, 2, 3, 4], [3, 4, 5]), [0, 2, 0]); assert.deepEqual(match([1, 2, 3], [1, 3]), [1, 1, 0]); assert.deepEqual(match([1, 3], [1, 2, 3]), [1, 0, 1]); assert.deepEqual(match([1, 2], [1, 2, 3]), [2, 0, 1]); assert.deepEqual(match([1, 2, 3], [1]), [1, 2, 0]); assert.deepEqual(match([], [4]), [0, 0, 1]); assert.deepEqual(match([1, 9, 3], [1, 5, 3]), [1, 0, 0]); assert.deepEqual(match([1], [1]), [1, 0, 0]) });
test('sizes rise at once and fall late', () => { let h = hold(undefined, 5, 0); h = hold(h, 9, 10); assert.equal(h.v, 9); h = hold(h, 4, 2000); assert.equal(h.v, 9); h = hold(h, 4, 3000); assert.equal(h.v, 4) });
test('the board can be said in words', () => { assert.equal(describe([]), ''); assert.equal(describe([{ kind: 'cells', label: 'Tray', v: ['Quill', null, 3], bad: [2] }, { ...line, limit: 5 } as Panel]), 'Tray: Quill, empty, 3, 1 bad. Late: now 2, limit 5'); assert.equal(describe([graph, cells(0)]), 'Roads: 2 points and 1 links, 1 active, 1 bad. Tray: empty'); assert.ok(describe([cells(80)]).endsWith('and 72 more')) });
test('names know when a road runs through them', () => { const b: [number, number, number, number] = [10, 10, 30, 20]; assert.ok(crosses(b, 0, 15, 50, 15)); assert.ok(crosses(b, 0, 0, 40, 30)); assert.ok(!crosses(b, 0, 25, 50, 25)); assert.ok(!crosses(b, 0, 15, 5, 15)); assert.ok(crosses(b, 20, 15, 20, 15)) });
test('a long label takes a second line, unless that pushes a panel out', () => {
  const w = (s: string) => s.length; assert.deepEqual(wrap('one two', 9, 9, w), ['one two']); assert.deepEqual(wrap('one two three', 8, 12, w), ['one two', 'three']); const l = wrap('one two three four five six', 8, 12, w); assert.equal(l.length, 2); assert.ok(l[1].length <= 12 && l[1].endsWith('…')); assert.ok(wrap('Thistledown', 5, 5, w)[0].length <= 5);
  const all = [cells(80, 'Thistledown'), grid, graph], p = plan(all, 360, 350, [], [1, 1, 1]); assert.equal(p.h.length, 3); assert.ok(p.total <= 350.01); assert.ok(p.y[1] >= p.y[0] + p.h[0] + 36); const s = plan(all, 360, 200, [], [1, 1, 1]); assert.equal(s.h.length, plan(all, 360, 200).h.length); assert.ok(!s.two.some(Boolean)); assert.equal(wrap('one two three four five six', 8, 12, w, 5).join(' '), 'one two three four five six'); assert.equal(plan(all, 360, 390, [], [4, 1, 0]).h.length, 3);
});
test('a line that must stay above its limit says so', () => { const p = { kind: 'line' as const, label: 'Right', v: [97], limit: 75 }; assert.match(describe([p]), /limit 75/); assert.match(describe([{ ...p, least: true as const }]), /at least 75/) });
