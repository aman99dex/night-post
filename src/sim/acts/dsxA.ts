import { Deque, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { shuffle, gap, int, py, Host, W } from '../kit.ts';

type S = 0 | 1 | 2 | 3 | 4;
const some = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const th = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const big = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
/** Ends a letter that was answered wrongly, and says why. */
const wrong = (r: Run, l: Letter, why: string) => { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) };
/** Calls from the kit, in the words of tonight, with what the letter carries. */
const calls = (kind: string, has: string): Night['calls'] => W.map(([a, b, c]) => [a, b, c.replace('letters', kind + 's').replace('letter', kind) + (a === 'take()' ? `. It has ${has}` : '')]);
/** The items of a list, tuple or deque the player gave. */
const row = (x: Val, what: string): Val[] => x instanceof List || x instanceof Tuple || x instanceof Deque ? x.a : raise('TypeError', `${what}, not ${typeName(x === undefined ? null : x)}`);
/** Work since the last answer, without the time spent asleep. */
const lap = (r: Run) => { const w = r.world, now = r.vm.now - r.waited, d = now - (w.from ?? 0); w.from = now; w.laps.push(d); if (w.laps.length > 40) w.laps.shift(); return d };
/** The history of that work against the time until the next letter comes. */
const laps = (r: Run, label: string): Panel => { const w = r.world, now = r.vm.now - r.waited - (w.from ?? 0), v = [...w.laps, ...(r.L.some(l => l.state === 'hand') ? [now] : [])]; return { kind: 'line', label, v: v.map(x => Math.min(x, w.gap * 6)), limit: w.gap, max: Math.max(w.gap * 1.5, Math.min(w.gap * 6, ...[Math.max(0, ...v)])) } };

// ---- the basins ----
const KINDS = ['mixed', 'tide', 'whirl', 'twins'];
type Basin = { kind: number; jars: Host[]; w: Map<Host, number>; sorted: number[]; stirs: number[]; last: number };
/** Puts sorted weights where the water left them. 0 mixed, 1 nearly in order from one side to the other, 2 nearly in order from the middle to the rim, 3 many that weigh the same. */
const settle = (r: Run, a: number[], kind: number) => {
  if (kind === 0 || kind === 3) return shuffle(a.slice(), r.rnd); // Water is not exact: neighbours change places a little.
  const near = a.map((x, i) => [i + (a.length > 200 ? 16 : 4) * r.rnd(), x]).sort((p, q) => p[0] - q[0]).map(q => q[1]), up = r.rnd() < .5 ? near : near.reverse(); if (kind === 1) return up;
  const n = a.length, mid = (n - 1) / 2, at = up.map((_, i) => i).sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid) || x - y), out: number[] = []; at.forEach((p, i) => out[p] = up[i]); return out;
};

// ---- the saw ----
type Cut = { m: number; lo: number; hi: number; price: number; depth: number; up: number; short: boolean };
type Slab = { w: number[]; b: number[]; purse: number; left: number; spent: number; least: number; cuts: Cut[]; best: Cut[]; dead: boolean };
const price = (s: Slab, lo: number, hi: number, m: number) => sum(s.w.slice(lo, hi + 1)) * s.b[m];
/** Pieces lo..hi hold parts, and mark m lies between part m and part m + 1. */
const cheapest = (s: Slab) => {
  const n = s.w.length, f = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0)), g = f.map(a => a.slice());
  for (let len = 2; len <= n; len++) for (let lo = 0; lo + len <= n; lo++) { const hi = lo + len - 1, all = sum(s.w.slice(lo, hi + 1)); f[lo][hi] = Infinity; for (let m = lo; m < hi; m++) { const c = all * s.b[m] + f[lo][m] + f[m + 1][hi]; if (c < f[lo][hi]) { f[lo][hi] = c; g[lo][hi] = m } } }
  const cuts: Cut[] = [], go = (lo: number, hi: number, depth: number, up: number) => { if (lo >= hi) return; const m = g[lo][hi], i = cuts.push({ m, lo, hi, price: price(s, lo, hi, m), depth, up, short: false }) - 1; go(lo, m, depth + 1, i); go(m + 1, hi, depth + 1, i) }; go(0, n - 1, 0, -1); return { least: f[0][n - 1], cuts };
};
/** Every cut as a point: across is the place on the slab, down is how many cuts came before it on the same piece. */
const tree = (label: string, s: Slab, cuts: Cut[]): Panel => { const deep = Math.max(1, ...cuts.map(c => c.depth)); return { kind: 'graph', label, nodes: cuts.map((c, i) => ({ x: (c.m + .5) / s.b.length, y: c.depth / deep, name: big(c.price), s: (c.short ? 3 : i === cuts.length - 1 && cuts !== s.best && cuts.length < s.b.length ? 2 : 4) as S })), edges: cuts.flatMap((c, i) => c.up < 0 ? [] : [{ a: c.up, b: i, s: (c.short ? 3 : 4) as S }]) } };

// ---- the houses ----
type House = { x: number; y: number };
/** Fewest steps from house 0 through a set of houses and back, and one way that has them. */
const shortest = (d: number[][], houses: number[]) => {
  const k = houses.length, full = 1 << k, f = new Float64Array(full * k).fill(Infinity), g = new Int8Array(full * k).fill(-1); houses.forEach((h, i) => f[(1 << i) * k + i] = d[0][h]);
  for (let m = 1; m < full; m++) for (let i = 0; i < k; i++) if (f[m * k + i] < Infinity) for (let j = 0; j < k; j++) if (!(m >> j & 1)) { const c = f[m * k + i] + d[houses[i]][houses[j]], q = (m | 1 << j) * k + j; if (c < f[q]) { f[q] = c; g[q] = i } }
  let end = 0, least = Infinity; for (let i = 0; i < k; i++) { const c = f[(full - 1) * k + i] + d[houses[i]][0]; if (c < least) { least = c; end = i } }
  const way: number[] = []; for (let m = full - 1, i = end; i >= 0;) { way.unshift(houses[i]); const p = g[m * k + i]; m &= ~(1 << i); i = p } return { least, way };
};
const walk = (d: number[][], way: number[]) => { let n = 0, at = 0; for (const h of way) { n += d[at][h]; at = h } return n + d[at][0] };
const nearest = (d: number[][], houses: number[]) => { const left = houses.slice(), way: number[] = []; let at = 0; while (left.length) { let n = 0; left.forEach((h, i) => { if (d[at][h] < d[at][left[n]]) n = i }); at = left.splice(n, 1)[0]; way.push(at) } return way };
const round = (label: string, w: any, way: number[], s: S): Panel => { const stops = [0, ...way]; return { kind: 'graph', label, nodes: w.at.map((h: House, i: number) => ({ x: h.x, y: h.y, name: String(i), s: (i === 0 ? 2 : way.includes(i) ? 1 : 0) as S })), edges: stops.map((a, i) => ({ a, b: stops[(i + 1) % stops.length], w: w.d[a][stops[(i + 1) % stops.length]], s })) } };

// ---- the mouse rooms ----
type Ring = { rooms: number[]; crumbs: number; layer: number; next: Set<number>; best: number; go: number };
type Deck = { n: number; crumbs: number[]; doors: [number, number][]; rings: Ring[]; best: number; way: number[]; pos: Map<number, [number, number]>; show: number[] };
const deck = (r: Run, wave: number): Deck => {
  const layers = [4, 4, 7][wave], rings: Ring[] = []; let n = 0; const raw: [number, number][] = [];
  for (let y = 0; y < layers; y++) for (let i = 0, k = wave === 2 ? some(r, 11, 15) : y === 0 || y === layers - 1 ? 1 : 2; i < k; i++) {
    const size = !wave ? 1 : r.rnd() < .45 ? 1 : some(r, 2, wave === 2 ? 8 : 5), rooms = Array.from({ length: size }, () => n++); rings.push({ rooms, crumbs: 0, layer: y, next: new Set(), best: 0, go: -1 });
    // Two loops that share their first room, or one loop. Now and then a short cut inside.
    const cut = size > 4 ? some(r, 2, size - 2) : size; for (const part of [rooms.slice(0, cut), [rooms[0], ...rooms.slice(cut)]]) if (part.length > 1) part.forEach((a, j) => raw.push([a, part[(j + 1) % part.length]])); if (size > 5 && r.rnd() < .5) raw.push([rooms[1], rooms[size - 1]]);
  }
  const gate = (q: Ring) => r.rnd() < .7 ? q.rooms[0] : pick(r, q.rooms), join = (a: number, b: number) => { if (rings[a].next.has(b)) return; rings[a].next.add(b); raw.push([gate(rings[a]), gate(rings[b])]) };
  rings.forEach((q, b) => { if (!q.layer) return; const over = rings.map((_, i) => i).filter(i => rings[i].layer === q.layer - 1), far = rings.map((_, i) => i).filter(i => rings[i].layer < q.layer && rings[i].layer >= q.layer - 3); join(pick(r, over), b); if (r.rnd() < .6) join(pick(r, far), b); if (r.rnd() < .3) join(pick(r, far), b) });
  if (!wave) join(0, rings.length - 1);
  const id = shuffle(Array.from({ length: n }, (_, i) => i), r.rnd), crumbs = id.map(() => some(r, 1, 9)); for (const q of rings) { q.rooms = q.rooms.map(x => id[x]); q.crumbs = sum(q.rooms.map(x => crumbs[x])) } const doors = shuffle(raw.map(([a, b]) => [id[a], id[b]] as [number, number]), r.rnd);
  for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; for (const j of q.next) if (rings[j].best > q.best) { q.best = rings[j].best; q.go = j } q.best += q.crumbs }
  let top = 0; rings.forEach((q, i) => { if (q.best > rings[top].best) top = i }); const way: number[] = []; for (let i = top; i >= 0; i = rings[i].go) way.push(i);
  // What fits on the board: the best walk, and what hangs beside it.
  const on = new Set<number>(); let size = 0; const add = (i: number) => { if (!on.has(i) && size + rings[i].rooms.length <= 56) { on.add(i); size += rings[i].rooms.length } }; for (const i of way) add(i); for (const i of [...way]) for (const j of rings[i].next) add(j); rings.forEach((_, i) => { if (rings.length < 20) add(i) });
  const pos = new Map<number, [number, number]>(), all = [...on].sort((a, b) => a - b), low = Math.max(...all.map(i => rings[i].layer)), wide = [...new Set(all.map(i => rings[i].layer))]; for (const y of wide) { const here = all.filter(i => rings[i].layer === y); here.forEach((i, k) => { const q = rings[i], cx = (k + .5) / here.length + ((y % 2) - .5) * .1 / here.length, cy = .08 + .84 * y / low, R = q.rooms.length > 1 ? 1 : 0; q.rooms.forEach((x, j) => { const a = 2 * Math.PI * j / q.rooms.length - Math.PI / 2; pos.set(x, [Math.min(1, Math.max(0, cx + R * .055 * Math.cos(a))), Math.min(1, Math.max(0, cy + R * .38 / (low + 1) * Math.sin(a)))]) }) }) }
  return { n, crumbs, doors, rings, best: rings[top].best, way, pos, show: [...pos.keys()] };
};

export const dsxA: Night[] = [
  {
    id: 'only-the-kth', place: 'river', words: ['Right jar', 'Wrong or late', 'In the tray'],
    title: 'Only that one', job: 'Find the one jar that each card asks for', need: [1, .95, .95], sizes: ['8 basins, 9 jars each', '24 basins, about 80 jars', '6 basins, about 10,000 jars'], par: 3952777,
    brief: ['Behind the harbour wall of Lowmere there is a door in the rock. It has no lock. Behind it a stair goes down, and nobody in the city can say who cut it, or how deep it is. No one keeps it. But every step has a number, and on some of them somebody left a thing half finished, and still running.', 'Step 9. Basins of sea water stand in the dark, and in the water stand clay jars, sealed, all of the same size. A card hangs over each basin: "the 412th lightest". Under the card is a small shelf, with room for one jar. The jars stand as the water left them. Through some basins a tide has run for years. In others the water has turned in a circle.', 'You cannot weigh a jar. But you can pour salt into a basin until one jar of your choice hangs still in the middle of the water. Every lighter jar then floats, and every heavier one lies on the ground. For each basin, find the jar that card.rank asks for, counted from 1, the lightest. Some jars weigh the same. Then either of them will do.'],
    calls: [...calls('card', '.jars, the list of jars in its basin, and .rank, the jar it wants: 1 is the lightest. A jar shows you nothing but jar.id'), ['stir(jars, jar)', '20 ticks for each jar', 'Put these jars into salt water in which `jar` hangs still. Up to 5 jars fit into a cup: 20 ticks for all of them. Gives three lists: the ones that float, the ones that hang, the ones that sink. Each keeps its order'], ['answer(card, jar)', '10 ticks', 'Put this jar on the shelf']],
    start: `# Puts all the jars in order, from light to heavy.\ndef in_order(jars):\n    if len(jars) < 2:\n        return jars\n    light, level, heavy = stir(jars, jars[0])\n    return in_order(light) + level + in_order(heavy)\n\nwhile is_open():\n    wait()\n    card = take()\n    row = in_order(card.jars)\n    answer(card, row[card.rank - 1])\n`,
    setup(r, w) {
      const n = [8, 24, 6][w], g = [1800, 23000, 2100000][w], kinds: number[] = []; while (kinds.length < n) kinds.push(...shuffle([0, 1, 1, 2, 2, 3], r.rnd)); let t = 0; r.world = { of: new Map(), cur: null, laps: [], gap: g, cost: [0, 0, 0, 0], bad: new Set<number>(), note: '' };
      for (let i = 0; i < n; i++) {
        const kind = w ? kinds[i] : 0, m = w ? some(r, w === 1 ? 70 : 9700, w === 1 ? 90 : 10300) : 9; let x = 100; const a = Array.from({ length: m }, () => x += some(r, 1, 9)); if (kind === 3) { const few = Array.from({ length: Math.ceil(m / [9, 12, 50][w]) }, () => some(r, 100, 100 + m * 4)); a.forEach((_, j) => a[j] = pick(r, few)); a.sort((p, q) => p - q) }
        const at = settle(r, a, kind), jars = at.map((_, j) => new Host('jar', { id: j + 1 })), b: Basin = { kind, jars, w: new Map(jars.map((h, j) => [h, at[j]])), sorted: a, stirs: [], last: -1 };
        const l = r.letter(t, t + g * [6, 5, 1.25][w], some(r, 0, 39), { rank: some(r, Math.ceil(m * .15), Math.floor(m * .85)) }, 'card'); l.h.at.jars = new List(jars.slice()); r.world.of.set(l, b); for (const h of jars) r.world.of.set(h, b); r.world.cur ??= b; t += 1 + Math.floor(g * (w === 2 ? .95 + .1 * r.rnd() : .7 + .6 * r.rnd()));
      }
      r.dawn = t + g * [6, 6, 1][w];
    },
    api: r => {
      const jar = (x: Val, f: string): Basin => { const b = x instanceof Host && x.kind === 'jar' ? r.world.of.get(x) : undefined; return b ?? raise('TypeError', `${f}() needs a jar from card.jars, not ${typeName(x === undefined ? null : x)}`) };
      return {
        stir: (_v, [x, h]) => {
          const a = row(x, 'stir() needs a list of jars first'), b = jar(h, 'stir'), me = b.w.get(h as Host)!, out: Val[][] = [[], [], []]; for (const j of a) { const v = j instanceof Host ? b.w.get(j) : undefined; if (v === undefined) { jar(j, 'stir'); raise('ValueError', 'stir() works in one basin at a time, and these jars come from two') } out[v! < me ? 0 : v! > me ? 2 : 1].push(j) }
          r.spend(a.length > 5 ? 20 * a.length : 20); const w = r.world; w.cur = b; b.last = b.jars.indexOf(h as Host); b.stirs.push(a.length); return new Tuple(out.map(o => new List(o)));
        },
        answer: (_v, [h, x]) => {
          const l = r.held(h, 'answer'), w = r.world, b: Basin = w.of.get(l); if (jar(x, 'answer') !== b) raise('ValueError', `that jar does not come from the basin of card ${l.h.at.id}`); r.spend(10); const me = b.w.get(x as Host)!, k = l.h.at.rank as number, d = lap(r); w.cost[b.kind] = d; w.cur = b; const late = r.late;
          if (b.sorted[k - 1] === me) { r.deliver(l, l.road); w.note = r.late > late ? 'right, but too late' : 'right' } else { const is = b.sorted.indexOf(me) + 1; w.note = `wrong, the ${th(is)} lightest, not the ${th(k)}`; wrong(r, l, `card ${l.h.at.id} wanted the ${th(k)} lightest jar, and got the ${th(is)}`) } if (w.note === 'right') w.bad.delete(b.kind); else w.bad.add(b.kind); return null;
        },
      };
    },
    view: r => {
      const w = r.world, b: Basin = w.cur, n = b.jars.length, k = Math.min(40, n), at = Array.from({ length: k }, (_, i) => Math.floor(i * n / k)), s = b.stirs.slice(-60), lo = Math.floor(b.sorted[0] * .9);
      return [
        { kind: 'bars', label: `Weights in this basin (${KINDS[b.kind]}), ${k} of ${big(n)} jars. Bright: about where you chose the last one`, v: at.map(i => b.w.get(b.jars[i])! - lo), max: b.sorted[n - 1] - lo, mark: b.last < 0 ? [] : [Math.min(k - 1, Math.floor(b.last * k / n))] },
        { kind: 'bars', label: `Jars in each stir, ${many(b.stirs.length, 'stir')} so far${w.note ? `. Last card: ${w.note}` : ''}`, v: s, max: n },
        { kind: 'bars', label: `Ticks for the last basin of each kind. The line: when the next one comes. Red: failed`, names: KINDS, v: w.cost.map((x: number) => Math.min(x, w.gap * 6)), limit: w.gap, max: w.gap * 2, bad: [...w.bad] },
      ];
    },
    hints: ['Look at the second panel. After the first stir you know how many jars float. Then you go on and put both sides in order, the floating ones and the ones on the ground. Which of them can hold your jar?', 'Say that 300 jars float, 1 hangs, and the card wants the 412th lightest. Where is it? And which number does it have among the jars on the ground? Be careful when several jars hang.', 'Now some basins are quick and others are terribly slow. In a slow one, almost no jar leaves the water at each stir. Look at the first panel: how do these jars stand, and which of them did you choose? The first jar, the middle one, any fixed place can be the worst place in some basin. Which choice can no tide have prepared for? It does not have to be perfect. To be careful about every choice costs more stirs than it saves.', 'import random\n\nwhile True:\n    light, level, heavy = stir(jars, ...)   # not a fixed place\n    if rank <= len(light):\n        jars = light\n    elif ...:\n        break                  # one of the hanging jars\n    else:\n        jars = heavy\n        rank -= ...            # who is lighter than all of these?'],
    card: { name: 'Quickselect', plain: 'To find one place in an order you do not need the order. Split around one item, keep the side that holds your place, and forget the other. If the splits are fair, the work is n + n/2 + n/4 and so on, which is about 2n and not n log n.', work: 'numpy.partition, nth_element in C++, medians and percentiles. The danger is real too: the first or the middle item as the splitting one is fine until the data is already in order, and data often is. A random choice compares at most about 3.4n times on average, and no fixed input is bad for it. Median of medians takes groups of five, finds the middle of each, and then the middle of those. That is never bad, for any input, but the care costs more than it saves on most days. Try it: here it is in time, with two or three times the work. nth_element usually starts quick and changes to a safe method when the splits go wrong.', practise: 'LeetCode 215 Kth Largest Element in an Array, 973 K Closest Points to Origin, 347 Top K Frequent Elements, 324 Wiggle Sort II', say: 'You want the 10 largest of a stream that never ends. Why is a small heap better there than splitting?', twist: 'The same basin now gets cards for the 10th, the 500th and the 990th lightest at once. How do you find all three without starting again each time?' },
    found: ['You put the last jar on its shelf. The shelf goes down a little under the weight, and far below something clicks.', 'It clicks for each of them, six times. Then the lamp on the next landing comes on by itself. Whoever built this wanted one jar from each basin, and never minded about the rest.'],
  },
  {
    id: 'which-first', place: 'yard', words: ['Cut and paid', 'Too dear or late', 'In the tray'],
    title: 'Which cut first', job: 'Cut every slab with the coins in its purse', need: [1, .95, .95], sizes: ['6 slabs, 4 marks', '24 slabs, 7 to 9 marks', '20 slabs, 20 to 23 marks'], par: 260662,
    brief: ['Step 41. A stone saw stands on this landing, driven by water, with a slot for coins. Slabs lean against the wall. Somebody drew chalk marks on them, went for lunch, and that was some years ago.', 'Each slab must be cut at every mark. slab.weights are the parts between the marks, from left to right. slab.blades has one number for each mark: soft stone needs blade 1, a hard vein needs blade 5. The saw lifts the whole piece that you cut, and wants coins for it: the weight of that piece times the number of the blade. Afterwards there are two pieces, and each of them is lighter.', 'So the cuts are given, but the price depends on their order. Use saw(slab, mark) for every mark before slab.due. In the first wave the purses are full. At Midnight they hold a little more than you need. In The rush slab.purse is the least that is enough, and not one coin more.'],
    calls: [...calls('slab', '.weights, a list with one part more than there are marks, .blades, a list with the blade for each mark, and .purse, its coins. Mark 0 lies between part 0 and part 1'), ['saw(slab, mark)', '5 ticks', 'Cut the piece that has this mark. False if the purse is too light: then the slab is lost']],
    start: `# From left to right, as anybody would.\nwhile is_open():\n    wait()\n    slab = take()\n    for mark in range(len(slab.blades)):\n        saw(slab, mark)\n`,
    setup(r, w) {
      const n = [6, 24, 20][w], g = [500, 9000, 40000][w]; let t = 0; r.world = { of: new Map(), cur: null, laps: [], gap: g };
      for (let i = 0; i < n; i++) {
        const m = [4, some(r, 7, 9), some(r, 20, 23)][w], s: Slab = { w: Array.from({ length: m + 1 }, () => some(r, 2, 30)), b: Array.from({ length: m }, () => pick(r, [1, 1, 2, 3, 5])), purse: 0, left: 0, spent: 0, least: 0, cuts: [], best: [], dead: false }, c = cheapest(s); s.least = c.least; s.best = c.cuts;
        s.purse = s.left = w === 2 ? c.least : w ? Math.ceil(1.2 * c.least) : Math.ceil(1.2 * sum(s.b.map((_, k) => price(s, k, m, k)))); const l = r.letter(t, t + g * 6, some(r, 0, 39), { weights: py(s.w), blades: py(s.b), purse: s.purse }, 'slab'); r.world.of.set(l, s); r.world.cur ??= s; t += 1 + gap(r, g);
      }
      r.dawn = t + g * 9;
    },
    api: r => ({
      saw: (_v, [h, x]) => {
        const l0 = r.byHost.get(h), w = r.world, dead = l0 && w.of.get(l0).dead, l = dead ? l0! : r.held(h, 'saw'), s: Slab = w.of.get(l), m = int(x === undefined ? null : x, 'the mark', 0, s.b.length - 1); if (s.cuts.some(c => c.m === m)) { if (dead) return false; raise('ValueError', `slab ${l.h.at.id} is already cut at mark ${m}`) }
        r.spend(5); w.cur = s; let lo = 0, hi = s.w.length - 1, up = -1; s.cuts.forEach((c, i) => { if (c.m < m && c.m + 1 > lo) { lo = c.m + 1; } if (c.m > m && c.m < hi) hi = c.m; if (c.lo <= m && m < c.hi) up = i });
        const p = price(s, lo, hi, m), short = p > s.left; s.cuts.push({ m, lo, hi, price: p, depth: up < 0 ? 0 : s.cuts[up].depth + 1, up, short }); s.spent += p; if (!short) s.left -= p;
        // A slab without coins is lost, but the board goes on adding up the player's order.
        if (dead) return false; if (short) { s.dead = true; w.sad = s; w.sadId = l.h.at.id; s.left = 0; lap(r); wrong(r, l, `slab ${l.h.at.id}: cut number ${s.cuts.length}, at mark ${m}, cost ${big(p)} coins, and the purse had ${big(s.purse - s.spent + p)}`); return false }
        r.emit('pay', { road: l.road }); if (s.cuts.length === s.b.length) { lap(r); r.deliver(l, l.road) } return true;
      },
    }),
    view: r => {
      const w = r.world, s: Slab = w.sad ?? w.cur, m = s.b.length, bad = s.dead, done = s.cuts.length === m;
      return [
        s.cuts.length ? tree(`${bad ? `Lost slab ${w.sadId}: your cuts and their price.` : 'Your cuts and their price, the first on top.'} ${done ? 'Together' : 'So far'} ${big(s.spent)}, purse ${big(s.purse)}${bad ? '. Red: no coins' : ''}`, s, s.cuts) : { kind: 'bars', label: 'The slab: the weight of each part', v: s.w },
        bad ? tree(`The same slab for ${big(s.least)} coins`, s, s.best) : { kind: 'cells', label: `The blade for each of the ${m} marks. Bright: already cut`, v: s.b, mark: s.cuts.map(c => c.m) },
        laps(r, `Ticks for each slab. The line: when the next one comes. ${m} marks make only ${m * (m + 1) / 2} different pieces`),
      ];
    },
    hints: ['Look at the two pictures of a lost slab. In yours, a heavy piece was lifted again and again. In the other one the pieces get light quickly, but it does not always cut in the middle. What else does it look at?', 'Rules such as "the cheapest cut first" or "the hard veins last" come close, and close is too dear. Suppose a friend tells you only which mark to cut first. What is left? Do the two pieces still have anything to do with each other?', 'So try every mark as the first one, and add the cheapest price of the left piece and of the right piece. That is correct, and with 25 marks it never ends. But every piece is only "from this part to that part". Read the third panel: how many such pieces are there? And is piece (3, 7) of this slab the same as piece (3, 7) of the last one?', 'best = {}                     # a new one for each slab\n\ndef cheapest(i, j):           # parts i to j as one piece\n    if i == j:\n        return 0\n    if (i, j) not in best:\n        weight = ...\n        for m in range(i, j):         # cut at m first\n            price = weight * blades[m] + ... + ...\n            ...                       # keep the lowest, and its mark\n    return best[i, j][0]\n\n# Then cut: the mark of the whole slab, then the left piece,\n# then the right piece, each with its own best mark.'],
    card: { name: 'Interval dynamic programming', plain: 'When a choice cuts a row into two parts that no longer touch each other, the best answer for a stretch comes from the best answers of shorter stretches. There are only about n²/2 stretches, and each tries at most n first cuts.', work: 'Databases choose the order of their joins with a close relative of this: the result is the same, the price is not. Multiplying a chain of matrices, parsing a sentence with a grammar (CYK) and building the best search tree have this shape too. The work grows with n³, so it is fine for 100 marks and hopeless for 10,000.', practise: 'LeetCode 1547 Minimum Cost to Cut a Stick, 312 Burst Balloons, 1039 Minimum Score Triangulation of Polygon, 1000 Minimum Cost to Merge Stones', say: 'In Burst Balloons you choose the last one of a stretch, not the first. Why does the first one not work there?', twist: 'Run the film backwards: the parts lie on the ground, and only neighbours may be glued together. The price is the weight of the new piece. How much of your program can you keep?' },
    found: ['The last slab falls apart into clean, straight pieces. You lay them side by side, and only then do you see it: they are steps. Each has a number cut into the front.', 'You carry them down to where the stair has a hole, and they fit. The saw drops one coin back into your hand. It is the only one all night that it did not keep.'],
  },
  {
    id: 'every-choice', place: 'network', words: ['Wound in time', 'Too long or late', 'In the tray'],
    title: 'Twelve small houses', job: 'Wind the clocks with the fewest steps', need: [1, .9, .9], sizes: ['8 rounds of 3 houses', '16 rounds of 5 or 6 houses', '10 rounds of 8 to 11 houses'], par: 350195,
    brief: ['Step 144. Here the shaft is wide, and in its wall hang twelve small houses, joined by stairs, ladders and two slides. Nobody lives in them. But each has a clock, and the clocks were made to be wound by hand. You can hear which ones have stopped.', 'You wait in house 0. A round is a list of the houses whose clocks have stopped, round.houses. Leave house 0, visit each house on the list once, and come home to house 0. STEPS[a][b] is the number of steps from house a to house b, and it already is the best way between them. Down is easier than up, so STEPS[b][a] is another number.', 'The clocks are old and patient, but your legs are not. Answer each round with the houses in the order that needs the fewest steps in all, before round.due. The houses and the stairs stay the same all night.'],
    calls: [...calls('round', '.houses, the list of houses to visit, from 1 to 11'), ['STEPS', '2 ticks a look', 'STEPS[a][b] is the number of steps from house a to house b'], ['answer(round, order)', '10 ticks', 'Walk the houses in this order. House 0 is not in the list: you start and end there']],
    start: `# Always goes to the nearest house that is left.\nwhile is_open():\n    wait()\n    round = take()\n    left = list(round.houses)\n    order = []\n    here = 0\n    while left:\n        nearest = left[0]\n        for house in left:\n            if STEPS[here][house] < STEPS[here][nearest]:\n                nearest = house\n        left.remove(nearest)\n        order.append(nearest)\n        here = nearest\n    answer(round, order)\n`,
    setup(r, w) {
      const n = [8, 16, 10][w], g = [700, 12000, 500000][w], sizes = [[3], [5, 6], [8, 9, 9, 10, 10, 11]][w]; let at: House[] = [], d: number[][] = [], lists: number[][] = [];
      for (; ;) {
        at = [{ x: .5, y: .02 }]; while (at.length < 12) { const h = { x: r.rnd(), y: .1 + .9 * r.rnd() }; if (at.every(q => Math.hypot(q.x - h.x, (q.y - h.y) * .6) > .13)) at.push(h) }
        d = at.map((a, i) => at.map((b, j) => i === j ? 0 : Math.round(12 + 70 * Math.abs(a.x - b.x) + (b.y > a.y ? 45 * (b.y - a.y) : 110 * (a.y - b.y)) + r.rnd() * 14))); for (let i = 0; i < 2; i++) { const a = some(r, 1, 5), b = some(r, 6, 11), [hi, lo] = at[a].y < at[b].y ? [a, b] : [b, a]; d[hi][lo] = 5 }
        for (let k = 0; k < 12; k++) for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
        lists = []; for (let i = 0; i < 400 && lists.length < n; i++) { const a = shuffle(Array.from({ length: 11 }, (_, k) => k + 1), r.rnd).slice(0, pick(r, sizes)), easy = walk(d, nearest(d, a)) === shortest(d, a).least; if (easy === !w || (w === 1 && r.rnd() < .1)) lists.push(a) } if (lists.length === n) break;
      }
      let t = 0; r.world = { at, d, of: new Map(), cur: null, laps: [], gap: g }; for (const a of lists) { const l = r.letter(t, t + g * 4, some(r, 0, 39), { houses: py(a) }, 'round'); r.world.of.set(l, { houses: a, ...shortest(d, a) }); t += 1 + gap(r, g) } r.dawn = t + g * 4;
    },
    consts: r => ({ STEPS: py(r.world.d) }),
    api: r => ({
      answer: (_v, [h, x]) => {
        const l = r.held(h, 'answer'), w = r.world, q = w.of.get(l), a = row(x, 'answer() needs a list of houses').map(y => int(y, 'a house', 0, 11)); if (a.includes(0)) raise('ValueError', 'leave house 0 out of the list. Every round starts and ends there'); const id = l.h.at.id; r.spend(10); lap(r);
        const odd = a.find(y => !q.houses.includes(y)), miss = q.houses.find((y: number) => !a.includes(y)), n = walk(w.d, a), late = r.late; const cur = { q, way: a.slice(0, 40), n, id, why: '' };
        const why = odd !== undefined ? `house ${odd} is not on the list of round ${id}` : miss !== undefined ? `round ${id} left out house ${miss}` : a.length > q.houses.length ? `round ${id} went to a house twice` : n > q.least ? `your round ${id} has ${n} steps, but ${q.least} are enough` : ''; cur.why = why; if (why) wrong(r, l, why); else { r.deliver(l, l.road); if (r.late > late) cur.why = 'late' } if (why || !w.sad) w.cur = cur; w.sad ||= !!why; return null; // The last wrong round stays on the board.
      },
    }),
    view: r => {
      const w = r.world, c = w.cur, hand = r.L.find(l => l.state === 'hand'), k = hand ? w.of.get(hand).houses.length : c?.q.houses.length ?? 0; let f = 1; for (let i = 2; i <= k; i++) f *= i; const v: Panel[] = [];
      if (!c) v.push(round('The twelve houses in the wall of the shaft', w, [], 0)); else { v.push(round(`Your round ${c.id}: ${c.n} steps${c.why && c.why !== 'late' ? '. Red: longer than it needs to be' : c.why ? ', but too late' : ''}`, w, c.way, c.why && c.why !== 'late' ? 3 : 4)); if (c.why && c.why !== 'late') v.push(round(`The same houses with ${c.q.least} steps`, w, c.q.way, 4)) }
      v.push(laps(r, `Ticks for each round. The line: when the next one comes. ${k ? `${k} houses have ${big(f)} orders` : ''}`)); return v;
    },
    hints: ['Look at the two pictures of a lost round. Going to the nearest house felt right at each step. Then one house was left over, far away, and the way back for it was long. Small repairs, such as changing two houses, help a little and then get stuck.', 'With 6 houses you can try all 720 orders. With 11 there are 39,916,800. But look at two of them: 3, 7, 5 and then the rest, or 7, 3, 5 and then the rest. The same clocks are wound, and you stand in the same house. Can the better way to go on be different?', 'It cannot. How you came there does not matter any more. Only two things matter: which clocks are still waiting, and where you stand. With 11 houses that makes about 11,000 situations and not 39 million orders. Remember the best way to go on for each. A row of windows, lit or dark, can be written as one whole number.', 'known = {}\n\ndef rest(left, here):\n    # left: one bit for each house that is still waiting\n    # gives (steps, next house)\n    if left == 0:\n        return STEPS[here][0], None\n    if (left, here) not in known:\n        best = None\n        for house in range(1, 12):\n            if left & (1 << house):\n                # go there, and then do the rest as well as possible\n                ...\n        known[left, here] = best\n    return known[left, here]\n\n# The stairs never change. What does that mean for `known`\n# when the next round comes?'],
    card: { name: 'Bitmask dynamic programming (Held and Karp)', plain: 'Many orders lead to the same situation: this set done, standing here. Solve each situation once. 11! orders become 2 to the power of 11 times 11 situations, and a set fits into one whole number.', work: 'Small delivery rounds, drilling holes, giving jobs to people, test runs where each step leaves the machine in another state. It is a way to make a hopeless search possible for about 20 things, not for 60: each new house doubles the work. For larger tours people use rules that come close, or solvers that prove their answer by cutting away most of the search.', practise: 'LeetCode 847 Shortest Path Visiting All Nodes, 1879 Minimum XOR Sum of Two Arrays, 943 Find the Shortest Superstring, 1986 Minimum Number of Work Sessions to Finish the Tasks', say: 'Why is it not enough to remember the best way for each set of houses, without the house where you stand?', twist: 'Some clocks may only be wound after another one. Which line of your program changes, and does the table get any bigger?' },
    found: ['Eleven clocks tick in the wall of the shaft, not quite together. After an hour they agree. It is only wood and air, says your head, they pull each other along.', 'The clock in house 0 never stopped. Under it hangs a list of the rounds, with a line for each night, in many different hands. Most lines have the number of steps. One of them says: "Fell down the slide. Faster."'],
  },
  {
    id: 'round-in-circles', place: 'ridge', words: ['Right', 'Wrong or late', 'In the tray'],
    title: 'The way back', job: 'Say how many crumbs one mouse can find', need: [1, .95, .95], sizes: ['8 floors, 6 rooms', '24 floors, about 14 rooms', '20 floors, about 280 rooms'], par: 153932,
    brief: ['Step 377. Behind the stair lie the mouse floors: small stone rooms, with small doors. Each door is a flap that opens one way only. A mouse that has pushed through cannot come back through it. Sometimes another way leads back to where it was. Often none does.', 'On each floor one mouse is let in. You choose the room, and then the mouse goes where it likes, through as many flaps as it likes. It may come through the same room again and again. The crumbs in a room are gone after the first visit. You want the mouse to find as many crumbs as one walk can give.', 'floor.crumbs has the crumbs in each room, and rooms are numbered from 0. floor.flaps is a list of (a, b): a flap from room a into room b. Answer with the most crumbs one mouse can find on this floor, before floor.due.'],
    calls: [...calls('floor', '.crumbs, a list with the crumbs in each room, and .flaps, a list of (a, b): a mouse can go from room a to room b'), ['answer(floor, crumbs)', '10 ticks', 'The most crumbs that one walk can give']],
    start: `# Follows every way, and never goes into the same room twice.\ndef walk(room, been):\n    best = 0\n    for next_room in ways[room]:\n        if next_room not in been:\n            best = max(best, walk(next_room, been | {next_room}))\n    return crumbs[room] + best\n\nwhile is_open():\n    wait()\n    floor = take()\n    crumbs = floor.crumbs\n    ways = [[] for room in crumbs]\n    for a, b in floor.flaps:\n        ways[a].append(b)\n    answer(floor, max(walk(room, {room}) for room in range(len(crumbs))))\n`,
    setup(r, w) {
      const n = [8, 24, 20][w], g = [900, 2600, 36000][w]; let t = 0; r.world = { of: new Map(), cur: null, laps: [], gap: g };
      for (let i = 0; i < n; i++) { let q = deck(r, w); while (w && q.way.every(k => q.rings[k].rooms.length < 3)) q = deck(r, w); const l = r.letter(t, t + g * 6, some(r, 0, 39), { crumbs: py(q.crumbs) }, 'floor'); l.h.at.flaps = new List(q.doors.map(x => new Tuple(x.slice()))); r.world.of.set(l, q); r.world.cur ??= { q, id: 1, said: null }; t += 1 + gap(r, g) } r.dawn = t + g * 9;
    },
    api: r => ({
      answer: (_v, [h, x]) => { const l = r.held(h, 'answer'), w = r.world, q: Deck = w.of.get(l), said = int(x === undefined ? null : x, 'the number of crumbs', 0), id = l.h.at.id; r.spend(10); lap(r); if (said !== q.best || !w.sad) w.cur = { q, id, said }; w.sad ||= said !== q.best; if (said === q.best) r.deliver(l, l.road); else wrong(r, l, said > q.best ? `floor ${id}: you promised ${big(said)} crumbs, but one mouse can find only ${big(q.best)}` : `floor ${id}: you said ${big(said)} crumbs, but one mouse can find ${big(q.best)}`); return null },
    }),
    view: r => {
      const w = r.world, { q, id, said } = w.cur as { q: Deck; id: number; said: number | null }, at = new Map(q.show.map((x, i) => [x, i])), on = new Set(said === null ? [] : q.way.flatMap(k => q.rings[k].rooms)), step = new Set(q.way.slice(1).map((k, i) => q.way[i] * 1000 + k)), ring = new Map(q.rings.flatMap((g, k) => g.rooms.map(x => [x, k] as [number, number]))), s: S = said === q.best ? 4 : 3;
      return [
        { kind: 'graph', arrows: true, label: `Floor ${id}${q.n > q.show.length ? `, ${q.show.length} of ${q.n} rooms` : ', with its crumbs'}. Flaps lead down, or round in a circle${said === null ? '' : `. ${s === 4 ? 'Green' : 'Red'}: the best walk`}`, nodes: q.show.map(x => ({ x: q.pos.get(x)![0], y: q.pos.get(x)![1], ...(q.show.length <= 24 && { name: String(q.crumbs[x]) }), s: on.has(x) ? s : 0 })), edges: q.doors.filter(([a, b]) => at.has(a) && at.has(b)).slice(0, 200).map(([a, b]) => { const i = ring.get(a)!, j = ring.get(b)!; return { a: at.get(a)!, b: at.get(b)!, s: (on.has(a) && on.has(b) && (i === j || step.has(i * 1000 + j)) ? s : 0) as S } }) },
        { kind: 'bars', label: said === null ? 'No answer yet' : `Crumbs on floor ${id}: what you said, and what one walk can give`, names: ['you said', 'one walk'], v: [Math.min(said ?? 0, 1e6), said === null ? 0 : q.best], bad: said === null || said === q.best ? [] : [0] },
        laps(r, 'Ticks for each floor. The line: when the next one comes'),
      ];
    },
    hints: ['Your program never goes into a room twice. The mouse may. Look for a room on the board with a way out and a little circle beside it. Your walk must choose one of them. What would a mouse do?', 'Take all rooms that a mouse can leave and come back to. If it finds one of them, can it find all of them? And can it still leave afterwards from any of them? What does that make of a whole circle of rooms?', 'One big room. Its crumbs are the sum, its flaps are all the flaps that lead out. If you do that with every group, no way back is left on the whole floor, and the question becomes easy: the best from here is my own crumbs and the best of the groups below. To ask for each room which rooms it can reach is correct, but too slow. Try this: walk everywhere and write a room down when you are finished with it. Then take the rooms from the last one written to the first, and walk the flaps backwards.', 'done = []\ndef out(room):           # 1. forwards\n    ...                   # visit every new room behind the flaps\n    done.append(room)     # finished: nothing new behind it\n\n# 2. backwards, from the room that finished last\nfor room in reversed(done):\n    if group[room] is None:\n        ...               # everything you reach through the flaps\n                          # turned round is one group\n\n# 3. The groups came out in an order. When you come to a group,\n#    are the groups that lead into it already finished?\n#    best[g] = crumbs of g + the best of those'],
    card: { name: 'Strongly connected components (Kosaraju, Tarjan) and the condensation', plain: 'Rooms that can all reach each other behave as one room. Squash each such group into one point, and what is left has no circles. Then you can go through it in order, and each point needs only the ones before it.', work: 'Build tools and compilers find groups of files or functions that need each other in a circle. If you draw who waits for whom, a group with more than one member is a deadlock. The type checker mypy handles modules that import each other as one unit. In a graph of links or payments, a large group is often the interesting part. The work is one look at each room and each flap, two or three times.', practise: 'LeetCode 1192 Critical Connections in a Network (the cousin for two-way streets), 2360 Longest Cycle in a Graph, 1857 Largest Color Value in a Directed Graph, 802 Find Eventual Safe States. CSES: Coin Collector', say: 'Why is the first room of the finishing order, read from the end, never inside a group that another group leads into?', twist: 'You may add new flaps so that a mouse can go from every room to every other room. Count the groups with no way in, and the groups with no way out. How many flaps do you need?' },
    found: ['You put down one crumb of your own and wait. After a while a mouse comes out of a flap, looks at you, eats it, and goes on through the next one. It does not come back. A minute later it does, from the other side.', 'Above the last flap somebody has cut a sentence into the stone, at the height of a mouse: "If you have been here before, you are in no hurry." The stair goes on down.'],
  },
];
