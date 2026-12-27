import test from 'node:test'; import assert from 'node:assert/strict';
import { ACTS, NIGHTS } from '../src/sim/nights.ts';
import { BEFORE, BROKEN, KEY, TAB, chart, claim, fresh, isDue, isOpen, keep, load, read, repairs, setAside, upgrade, write, type Store } from '../src/ui/save.ts';
const box = (x: Record<string, string> = {}, room = Infinity) => { const m = new Map(Object.entries(x)); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { let n = v.length; for (const [a, b] of m) if (a !== k) n += b.length; if (n > room) throw new Error('quota'); m.set(k, v) } } satisfies Store & { m: Map<string, string> } };
const w = (best = 10, next = 0) => ({ best, at: 1, next, reps: 0, runs: [12, best] }), ids = ACTS[0].nights.map(n => n.id);
const v1 = { v: 1, night: 2, code: { 0: 'a = 1', 2: 'b = 2', 99: 'gone' }, lib: 'def f(): pass', won: { 0: w(5), 1: w(6) }, hints: { 0: 1 }, fails: { 2: 3 }, kept: { 1: 'old' }, tried: { 2: 'x' }, read: { 0: true }, muted: true };

test('version 1 numbers become names', () => {
  const s = upgrade(structuredClone(v1)); assert.deepEqual(s, { ...fresh(), night: ids[2], code: { [ids[0]]: 'a = 1', [ids[2]]: 'b = 2' }, lib: 'def f(): pass', won: { [ids[0]]: w(5), [ids[1]]: w(6) }, hints: { [ids[0]]: 1 }, fails: { [ids[2]]: 3 }, kept: { [ids[1]]: 'old' }, tried: { [ids[2]]: 'x' }, read: { [ids[0]]: true }, muted: true });
  assert.equal(upgrade({ v: 1, code: { 0: 'x' }, night: 0 }).code[ids[0]], 'x', 'missing parts are filled in');
});
test('version 2 comes back as it was, and new fields get a value', () => {
  const old = { v: 2, night: ids[1], code: { [ids[0]]: 'x', 'a-later-night': 'y' }, lib: 'l', won: { [ids[0]]: w() }, hints: {}, fails: {}, kept: {}, tried: {}, read: {}, muted: false };
  const r = read(old); assert.equal(r.dropped, false); assert.deepEqual(r.save, { ...old, words: {}, letter: '', size: 'medium', volume: 1 }); assert.deepEqual(upgrade(JSON.parse(JSON.stringify(r.save))), r.save);
});
test('things that are not a save are refused', () => { for (const x of [null, 3, 'x', [], {}, { v: 3, code: {} }, { v: 2 }, { v: 2, code: null }, { v: 2, code: [] }]) assert.throws(() => upgrade(x)) });
test('a broken save keeps its exact text, and never replaces an earlier one', () => {
  const s = box({ [KEY]: '{"v":2,"code":{"first-li' }); let r = load(s); assert.equal(r.safe, true); assert.equal(r.broken, '{"v":2,"code":{"first-li'); assert.equal(s.m.get(BROKEN), '{"v":2,"code":{"first-li'); assert.deepEqual(r.save, fresh());
  load(s); assert.equal(s.m.has(BROKEN + '-2'), false, 'the same text is kept once'); s.m.set(KEY, 'other'); load(s); assert.equal(s.m.get(BROKEN + '-2'), 'other'); assert.equal(s.m.get(BROKEN), '{"v":2,"code":{"first-li');
});
test('a save that is partly broken keeps the good code and the old text', () => {
  const text = JSON.stringify({ v: 2, night: 5, code: { [ids[0]]: 'good', [ids[1]]: 7 }, won: null, lib: 'l' }), s = box({ [KEY]: text }), r = load(s);
  assert.equal(r.broken, text); assert.equal(s.m.get(BROKEN), text); assert.equal(r.save.code[ids[0]], 'good'); assert.deepEqual(r.save.won, {}); assert.equal(r.save.night, NIGHTS[0].id);
  assert.deepEqual(upgrade({ v: 2, code: {}, won: { a: { best: 3 } } }).won.a, { best: 3, at: 0, next: 0, reps: 0, runs: [] });
});
test('no room to keep the broken text means it is not safe to write', () => { const s = box({ [KEY]: 'x'.repeat(80) }, 100); assert.equal(load(s).safe, false); assert.equal(keep(s, BROKEN, 'y'.repeat(80)), ''); assert.equal(s.m.get(KEY), 'x'.repeat(80)) });
test('a replaced save is set aside, twice deep', () => { const s = box(); for (const t of ['a', 'b', 'b', 'c']) assert.ok(setAside(s, t)); assert.equal(s.m.get(BEFORE), 'c'); assert.equal(s.m.get(BEFORE + '-2'), 'b'); assert.equal(setAside(box({}, 5), 'too long'), false) });
test('only the newest tab writes', () => {
  const s = box(), a = fresh(), b = { ...fresh(), lib: 'b' }; claim(s, 'A'); assert.equal(write(s, 'A', a), 'ok'); claim(s, 'B'); assert.equal(write(s, 'B', b), 'ok'); assert.equal(write(s, 'A', a), 'other'); assert.equal(JSON.parse(s.m.get(KEY)!).lib, 'b');
  claim(s, 'A'); assert.equal(write(s, 'A', a), 'ok'); s.m.delete(TAB); assert.equal(write(s, 'B', b), 'ok'); assert.equal(write(box({}, 5), 'A', a), 'full');
});
test('every act is open at once, and its nights open one by one', () => {
  const S = fresh(); assert.ok(isOpen(S, ids[0])); assert.ok(!isOpen(S, ids[1])); assert.ok(!isOpen(S, 'nowhere')); S.won[ids[0]] = w(); assert.ok(isOpen(S, ids[1]));
  for (const a of ACTS.slice(1)) { if (a.nights[0]) assert.ok(isOpen(S, a.nights[0].id)); if (a.nights[1]) assert.ok(!isOpen(S, a.nights[1].id)) }
});
test('repairs: at most three, all due, kept until done, in a mixed order', () => {
  const S = fresh(), now = 1000; ids.forEach((i, k) => S.won[i] = w(1, k < 5 ? 500 : 2000)); const seq = (v: number[]) => () => v.shift() ?? 0;
  const a = repairs(S, [], now, seq([.9, .5, .1])); assert.equal(new Set(a).size, 3); assert.ok(a.every(i => isDue(S, i, now))); assert.notDeepEqual(a, repairs(S, [], now, seq([0, 0, 0])));
  S.won[a[0]].next = 9999; const b = repairs(S, a, now); assert.deepEqual(b.slice(0, 2), a.slice(1)); assert.equal(b.length, 3); assert.ok(!b.includes(a[0])); assert.deepEqual(repairs(fresh(), a, now), []);
});
test('the chart needs two runs and survives equal numbers', () => { assert.equal(chart([5], 5, 5, 'ticks'), ''); for (const r of [[5, 5], [900, 20, 30]]) { const c = chart(r, Math.min(...r), 5, 'ticks'); assert.doesNotMatch(c, /NaN|Infinity/); assert.equal(c.match(/class="run/g)!.length, r.length + 1); assert.equal(c.match(/ best"/g)!.length, 1) } });
test('the winning code comes back with the save, and a damaged one is dropped', () => { const S: any = fresh(); S.won[ids[0]] = { ...w(), code: 'x = 1' }; S.won[ids[1]] = { ...w(), code: 7 }; const r = upgrade(JSON.parse(JSON.stringify(S))); assert.equal(r.won[ids[0]].code, 'x = 1'); assert.ok(!('code' in r.won[ids[1]])) });
