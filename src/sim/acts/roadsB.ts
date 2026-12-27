import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import { rng, type Night, type Panel } from '../run.ts';
import { shuffle, gap, int, question, answer, Host, W } from '../kit.ts';

const rows = (x: Val, f: string, what: string, vm: any): Val[] => { if (x === null || x === undefined || typeof x !== 'object' || x instanceof Host) raise('TypeError', `${f}() needs a list of ${what}, not ${typeName(x ?? null)}`); const a = vm.list(x); if (a.length > 2000) raise('ValueError', `${f}() was given ${a.length} ${what}. That is far too many`); return a };
const bit = (x: Val, f: string) => { if (typeof x !== 'boolean') raise('TypeError', `${f}() needs True or False, not ${typeName(x ?? null)}`); return x as boolean };

// ---- permits: a hillside is one list of open columns per terrace ----
const inLine = (r: number, c: number, q: number, k: number) => c === k || Math.abs(c - k) === Math.abs(r - q);
/** Places the narrowest terrace first. Returns true if a safe layout exists. */
const solvable = (open: number[][]): boolean => {
  const put: [number, number][] = [];
  const go = (left: number[]): boolean => {
    if (!left.length) return true; let row = -1, best: number[] | null = null;
    for (const r of left) { const s = open[r].filter(c => put.every(([q, k]) => !inLine(r, c, q, k))); if (!best || s.length < best.length) { row = r; best = s } }
    const rest = left.filter(r => r !== row); for (const c of best!) { put.push([row, c]); if (go(rest)) return true; put.pop() } return false;
  };
  return go(open.map((_, i) => i));
};
const hillside = (rnd: () => number, n: number, wide: number, tight: number, want: boolean): number[][] => {
  for (; ;) {
    const all = Array.from({ length: n }, (_, i) => i), narrow = new Set(shuffle(all.filter(x => x >= n * .4), rnd).slice(0, tight));
    const open = all.map(r => shuffle(all.slice(), rnd).slice(0, narrow.has(r) ? 2 + Math.floor(rnd() * 2) : wide + Math.floor(rnd() * 3)).sort((a, b) => a - b));
    if (solvable(open) === want) return open;
  }
};
const clash = (put: Map<number, number>) => { const a = [...put], bad = new Set<number>(); for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) if (inLine(a[i][0], a[i][1], a[j][0], a[j][1])) { bad.add(a[i][0]); bad.add(a[j][0]) } return bad };

// ---- the flood: near[j] is a list of [junction, ticks to walk]; a leak is [junction, first tick of water, tick it is reported] ----
type Road = [number, number];
/** The tick the water reaches each junction. */
const floods = (near: Road[][], leaks: number[][], tide: number) => { const f = near.map(() => Infinity); for (const [j, t] of leaks) { if (t >= f[j]) continue; f[j] = t; const q = [j]; for (let i = 0; i < q.length; i++) for (const [n] of near[q[i]]) if (f[q[i]] + tide < f[n]) { f[n] = f[q[i]] + tide; q.push(n) } } return f };
/** The earliest tick a courier leaving junction 0 at `t` can stand on each junction while it is still dry. The office stands on a hill: water runs around it. */
const arrivals = (near: Road[][], wet: number[], t: number) => {
  const V = near.length, a: number[] = new Array(V).fill(Infinity), done: boolean[] = new Array(V).fill(false); a[0] = t;
  for (; ;) { let j = -1, m = Infinity; for (let i = 0; i < V; i++) if (!done[i] && a[i] < m) { m = a[i]; j = i } if (j < 0) return a; done[j] = true; for (const q of near[j]) { const x = m + q[1]; if (x < a[q[0]] && x < wet[q[0]]) a[q[0]] = x } }
};
/** Valleys worth playing, for each wave: an orderly program gets every letter out, a simpler one (urgency by the water at the door) still wins, and each shortcut loses. In the first wave the starting code wins. Found by playing thousands of them with every solution, so search again after any change to valley() or to the costs. */
const VALLEYS = [
  [1339, 1819, 2043, 3307, 3839, 4350, 5505, 5568, 6970, 10481, 10521, 10802, 12446, 13105, 13276, 15615, 17937, 19428, 20180, 22563, 23049, 65307],
  [454, 30013, 20023, 30085, 30301, 20339, 20403, 20436, 30520, 30601, 30610, 20581, 20678, 30774, 30781, 20795, 20823, 30913, 20851, 20898, 30984, 20918, 11214, 11237, 11279, 11289, 11497, 11519],
  [106, 130, 20015, 10034, 30123, 30167, 20187, 10236, 30245, 20323, 20355, 30317, 10380, 10389, 30364, 30366, 10457, 30450, 30467, 30473, 10614, 20673, 10654, 30625, 30627, 30728, 20825],
];
/** Draws a valley with its water and its post, or null if it did not work out. */
const valley = (seed: number, V: number, n: number, T: number, tide: number, springs: number, len: number) => {
  const rnd = rng(seed);
  const pos: number[][] = [[.04, .5]]; for (let k = 0; pos.length < V && k < 5000; k++) { const p = [.02 + rnd() * .96, .03 + rnd() * .94]; if (pos.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > .72 / Math.sqrt(V))) pos.push(p) } if (pos.length < V) return null;
  const far = (a: number, b: number) => Math.sqrt((pos[a][0] - pos[b][0]) ** 2 + (pos[a][1] - pos[b][1]) ** 2), key = new Set<number>(), near: Road[][] = pos.map(() => []), edges: number[][] = [], unit = 1 / Math.sqrt(V);
  const join = (a: number, b: number, mud = rnd() < .42 ? 4 + rnd() * 3 : .5 + rnd() * .5) => { const k = Math.min(a, b) * 100 + Math.max(a, b); if (a === b || key.has(k)) return; key.add(k); const d = Math.max(1, Math.round(len * far(a, b) / unit * mud)); near[a].push([b, d]); near[b].push([a, d]); edges.push([Math.min(a, b), Math.max(a, b), d]) };
  for (let i = 1; i < V; i++) { let b = 0; for (let j = 0; j < i; j++) if (far(i, j) < far(i, b)) b = j; join(i, b) }
  for (let i = 0; i < V; i++) { const d = pos.map((_, j) => far(i, j)); pos.map((_, j) => j).sort((a, b) => d[a] - d[b]).slice(1, 4).forEach(j => join(i, j)) }
  // A few long muddy roads: few junctions on the way, but slow.
  for (let i = 0; i < V / 10; i++) { const a = i % 2 ? Math.floor(rnd() * V) : 0, far3 = pos.map((_, j) => j).filter(j => far(a, j) > unit * 2 && far(a, j) < unit * 5); if (far3.length) join(a, far3[Math.floor(rnd() * far3.length)], 4 + rnd() * 2) }
  const calm = arrivals(near, near.map(() => Infinity), 0), long = Math.max(...calm), hop = floods(near, [[0, 0, 0]], 1);
  // Later leaks are reported long before they open, so no courier already on the road can be caught by one.
  const leaks: number[][] = []; for (let i = 0; i < springs; i++) { const early = i < 1, told = early ? 0 : Math.round(T * (.08 + .28 * (i - 1) / springs + rnd() * .05)), at = early ? Math.round(rnd() * tide * .5) : told + Math.round(long * 1.1), ok = pos.map((_, j) => j).filter(j => hop[j] >= 3 && at + hop[j] * tide > T * .5 && !leaks.some(l => l[0] === j)); if (!ok.length) return null; leaks.push([ok[Math.floor(rnd() * ok.length)], at, told]) }
  const told = leaks.map(l => l[2]), known = (t: number) => told.filter(x => x <= t).length, water = leaks.map((_, i) => floods(near, leaks.slice(0, i + 1), tide));
  // lasts(f)[j] is the last moment a courier can leave for j, if the water at tick t is f(t).
  const lasts = (f: (t: number) => number[]) => { const c = new Array(V).fill(-1); for (let i = 0; i <= 60; i++) arrivals(near, f(T * i / 60), T * i / 60).forEach((a, j) => { if (a < Infinity) c[j] = T * i / 60 }); return c as number[] }, cut = lasts(t => water[known(t) - 1]);
  const first = lasts(() => water[0]);
  const guess = water.map((f, i) => i ? lasts(() => f) : first);
  // An orderly office must be able to get a whole load away in time: junctions cut off before tight(t) take no more of it.
  const post: [number, number][] = [], load = [[0, .6], [.3, .15], [.55, .15]], loads = new Map<number, number[]>(), ends = [...new Set(cut)];
  const seen = new Map<number, number>(), tight = (t: number, i: number) => { const q = loads.get(t); if (!q) return -1; if (i % 8 && seen.has(t)) return seen.get(t)!; const m = Math.max(-1, ...ends.filter(e => e < T * .9 && T * .06 + V * 100 * cut.filter(c => c <= e).length + (1 + q.reduce((s, k, i) => cut[i] <= e ? s + k : s, 0)) * T / n * .68 >= e - t)); seen.set(t, m); return m };
  // News of a new leak must not doom a letter that looked safe and was put last.
  const fair = (t: number, j: number) => cut[j] > t + T * .3 || guess[known(t) - 1][j] < cut[j] + T * .02;
  while (post.length < n) {
    let u = rnd(), t = Math.round(T * .8 * rnd()); for (const [a, s] of load) { if (u < s) { t = Math.round(T * a); if (!loads.has(t)) loads.set(t, new Array(V).fill(0)); break } u -= s }
    const no = springs > 1 && rnd() < (t < T * .1 ? .06 : .3), wetAt = water[known(t) - 1], full = tight(t, post.length), w = cut.map((c, j) => !j ? 0 : no ? (c < t ? .3 + (first[j] > t ? 3 : 0) + (wetAt[j] > t ? 2 : 0) : 0) : c > t + T * .03 && fair(t, j) && c > full ? .25 + 6 * Math.exp(-(c - t) / (T * .1)) : 0), s = w.reduce((a, b) => a + b, 0); if (!s) continue;
    let x = rnd() * s, j = 0; while (x >= w[j]) x -= w[j++]; post.push([t, j]); const q = loads.get(t); if (q && !no) q[j]++;
  }
  shuffle(post, rnd).sort((a, b) => a[0] - b[0]);
  return { pos, near, edges, leaks, cut, post, long, k: -1, wet: near.map(() => Infinity), blue: new Set<number>() };
};

export const roadsB: Night[] = [
  {
    id: 'one-cart', title: 'One cart', job: 'Load the best cart each road can hold', need: [1, 1, .98], sizes: ['8 carts, crates of one weight', '60 carts, 18 crates of every weight', '120 carts, 36 crates of every weight'], par: 42809,
    brief: ['Rain has eaten half of the hill road. What is left is thin, so every village gets one cart, once. The crates wait in the yard behind the post office, and more arrive as the night goes on.', 'Each letter asks for one loading plan. letter.limit is the most weight its road can hold. letter.crates is how many crates stood in the yard when the letter was written, so the plan may use crates 0 to letter.crates - 1. Nothing leaves the yard tonight, so two plans may use the same crate.', 'Find the crate numbers with the highest total worth that stay within the limit, then load(letter, crates). A cart that carries less than the best possible is turned back at the first bridge.'],
    calls: [...W, ['crate(n)', '4 ticks', 'Walk to crate n in the yard: .number, .weight, .worth'], ['load(letter, crates)', '10 ticks', 'Load these crate numbers and send the cart']],
    start: `# Loads the crates that are worth the most for their weight.\nwhile is_open():\n    wait()\n    letter = take()\n    yard = [crate(n) for n in range(letter.crates)]\n    yard.sort(key=lambda c: c.worth / c.weight, reverse=True)\n    room = letter.limit\n    cart = []\n    for c in yard:\n        if c.weight <= room:\n            cart.append(c.number)\n            room -= c.weight\n    load(letter, cart)\n`,
    setup(r, w) {
      const K = [8, 18, 36][w], n = [8, 60, 120][w], [lo, hi] = [[20, 40], [40, 80], [70, 140]][w], g = [2000, 10000, 32000][w];
      const cr = Array.from({ length: K }, (_, i) => { const u = r.rnd(), weight = w ? 6 + Math.floor(u * 24) : 9; return new Host('crate', { number: i, weight, worth: weight + 8 + Math.floor(r.rnd() * 9) }) });
      const best: Int32Array[] = [new Int32Array(hi + 1)]; for (const c of cr) { const p = best[best.length - 1], q = p.slice(); for (let m = c.at.weight; m <= hi; m++) q[m] = Math.max(q[m], p[m - c.at.weight] + c.at.worth); best.push(q) }
      let t = 0; for (let i = 0; i < n; i++) { r.letter(t, t + g * 14, Math.floor(r.rnd() * 40), { crates: Math.ceil(K * (.4 + .6 * (i + 1) / n)), limit: lo + Math.floor(r.rnd() * (hi - lo + 1)) }); t += 1 + gap(r, g) }
      r.world = { cr, best, walks: cr.map(() => 0), at: -1, last: null, gaps: [] as number[] }; r.dawn = t + g * 15;
    },
    api: r => ({
      crate: (_v, [x]) => { const w = r.world, n = int(x, 'the crate number', 0, w.cr.length - 1), here = r.L[r.nextL - 1]?.h.at.crates ?? 0; if (n >= here) raise('ValueError', `crate ${n} has not come yet. There are ${here} crates in the yard, numbered from 0`); r.spend(4); w.walks[n]++; w.at = n; return w.cr[n] },
      load: (vm, [h, x]) => {
        const l = r.held(h, 'load'), w = r.world, a = rows(x, 'load', 'crate numbers', vm).map(q => int(q, 'a crate number', 0, l.h.at.crates - 1)), { limit, crates, id } = l.h.at; r.spend(10);
        const weight = a.reduce((s, n) => s + w.cr[n].at.weight, 0), worth = a.reduce((s, n) => s + w.cr[n].at.worth, 0), top = w.best[crates][limit], twice = a.find((n, i) => a.indexOf(n) !== i);
        const why = twice !== undefined ? `cart ${id} was given crate ${twice} twice, but there is only one` : weight > limit ? `cart ${id} weighed ${weight} and its road holds ${limit}` : worth < top ? `cart ${id} carried worth ${worth}, but ${top} was possible` : '';
        const ideal: number[] = []; for (let k = crates, m = limit; k > 0; k--) if (w.best[k][m] !== w.best[k - 1][m]) { ideal.push(k - 1); m -= w.cr[k - 1].at.weight } w.last = { a, ideal, weight, worth, top, limit, crates, bad: !!why }; w.gaps.push(twice !== undefined || weight > limit ? top : top - worth); if (w.gaps.length > 60) w.gaps.shift();
        if (why) { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); return null;
      },
    }),
    view: r => {
      const w = r.world, l = w.last, v: Panel[] = [{ kind: 'bars', label: 'Walks to each crate tonight', v: w.walks.slice(), mark: w.at < 0 ? [] : [w.at] }]; if (!l) return v; const kg = w.cr.slice(0, l.crates).map((c: any) => c.at.weight);
      v.unshift({ kind: 'bars', label: `Your last cart: worth ${l.worth}, weight ${l.weight} of ${l.limit}`, v: kg, [l.bad ? 'bad' : 'mark']: l.a }); if (l.bad) v.splice(1, 0, { kind: 'bars', label: `The best cart: worth ${l.top}`, v: kg, mark: l.ideal }); else v.push({ kind: 'line', label: 'Worth left behind by each cart', v: w.gaps.slice() }); return v;
    },
    hints: ['Compare your last cart with the best cart on the board. Yours often has empty room left. The best crate for its weight can block two others that would fit together.', 'Look only at the last crate in the yard. It stays behind, or it goes on the cart. In each case, what question is left about the crates before it, and how much room is left?', 'Trying both ways is correct. Now watch the walks to each crate: the first crates are visited thousands of times, often for the same question, the same few crates with the same room left. How many different questions are there really? Each letter is one of them too.', 'known = {}\ndef best(k, room):\n    # the best cart from the first k crates: (worth, crate numbers)\n    if k == 0:\n        return (0, ())\n    if ...:                # answered before?\n        return ...\n    # leave crate k - 1 behind, or take it if it fits\n    ...\n    known[(k, room)] = ...\n    return ...'],
    card: { name: 'Dynamic programming (0/1 knapsack)', plain: 'Split a big question into smaller ones of the same shape, and write down every answer, so no question is worked out twice.', work: 'Tools that compare two versions of a file, spell checkers, and choosing which projects fit a budget. functools.cache on a pure function is the same move. The work grows with crates times limit, so a very large limit makes it slow again.', practise: 'LeetCode 416 Partition Equal Subset Sum, 322 Coin Change, 494 Target Sum, 198 House Robber', say: 'Why does picking the best worth per weight fail here, and when would it be right?', twist: 'Keep one row of answers instead of a full table. In which direction must you fill it, and what goes wrong in the other direction?' },
    found: ['The carts go up the hill with no empty corner. The road holds.', 'A note comes back, tied to an axle: "Loads good. Third bridge is mostly moss, but it is honest moss. W. Tallow, roads."', 'One crate in the yard was never on your list. It is addressed to the cellar of the post office. As far as you know, the post office has no cellar.'],
  },
  {
    id: 'permits', title: 'Powder permits', job: 'Place the barrels, or show that nobody can', need: [1, .97, .95], sizes: ['10 hillsides, 5 terraces', '50 hillsides, 7 terraces', '120 hillsides, 12 terraces'], par: 837745, words: ['Decided', 'Late or wrong', 'In the tray'],
    brief: ['Wren Tallow wants to blast a new road above the flooded one. Her powder must wait on the hillsides, one barrel on every terrace. If one barrel burns, fire runs in straight lines: straight up and down the slope, and along both slants. Rock does not stop it. So no two barrels may stand in line.', 'Each letter is one hillside. letter.size is the number of terraces, and also the number of places on each. letter.open[row] is a list of the places on that terrace that are not rock. A slant moves one place sideways for each terrace.', 'Set the hillside up on the model table with lay_out(letter). Place and lift barrels until every terrace has one and the layout is safe, then approve(letter). Some hillsides have no safe layout. Refuse those, but only those.'],
    calls: [...W, ['lay_out(letter)', '2 ticks', 'Clear the model table and set up this hillside'], ['place(row, col)', '4 ticks', 'Put the barrel of terrace row at place col'], ['lift(row)', '2 ticks', 'Take the barrel of terrace row away'], ['safe()', '3 ticks', 'True if no two barrels on the table stand in line'], ['approve(letter)', '10 ticks', 'Sign the layout that is on the table'], ['refuse(letter)', '10 ticks', 'Say that no safe layout exists']],
    start: `# Tries every layout. When all barrels are down, looks if it is safe.\ndef fill(letter, row):\n    if row == letter.size:\n        return safe()\n    for col in letter.open[row]:\n        place(row, col)\n        if fill(letter, row + 1):\n            return True\n        lift(row)\n    return False\n\nwhile is_open():\n    wait()\n    letter = take()\n    lay_out(letter)\n    if fill(letter, 0):\n        approve(letter)\n    else:\n        refuse(letter)\n`,
    setup(r, w) {
      const n = [10, 50, 120][w], size = [5, 7, 12][w], g = [5000, 16000, 14000][w]; let t = 0; const can = new Map();
      for (let i = 0; i < n; i++) { const ok = r.rnd() < .65, open = hillside(r.rnd, size, [3, 3, 6][w], [1, 4, 5][w], ok); const l = r.letter(t, t + g * 5, Math.floor(r.rnd() * 40), { size, open: new List(open.map(a => new List(a))) }); can.set(l, { ok, open: open.map(a => a.slice()) }); t += 1 + gap(r, g) }
      r.world = { can, put: new Map(), on: null, size, last: -1, deep: [] as number[], tries: [] as number[], bad: [] as number[], n: 0, open: [] }; r.dawn = t + g * 6;
    },
    api: r => {
      const w = () => r.world, on = (f: string) => w().on ?? raise('RuntimeError', `the table is empty. Call lay_out(letter) before ${f}()`), row = (x: Val) => int(x, 'the terrace', 0, w().size - 1);
      const move = (k = -1) => { w().last = k; w().deep.push(w().put.size); if (w().deep.length > 80) w().deep.shift() };
      const end = (l: any, why: string) => { const s = w(); s.tries.push(s.on === l ? s.n : 0); if (why) s.bad.push(s.tries.length - 1); if (s.tries.length > 40) { s.tries.shift(); s.bad = s.bad.map((x: number) => x - 1).filter((x: number) => x >= 0) } if (why) { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); if (s.on === l) s.on = null; return null };
      return {
        lay_out: (_v, [h]) => { const l = r.held(h, 'lay_out'); r.spend(2); Object.assign(w(), { on: l, put: new Map(), last: -1, n: 0, open: w().can.get(l).open }); move(); return null },
        place: (_v, [a, b]) => { on('place'); const s = w(), y = row(a), x = int(b, 'the place', 0, s.size - 1); if (!s.open[y].includes(x)) raise('ValueError', `place ${x} on terrace ${y} is rock. Open places: ${s.open[y].join(', ')}`); if (s.put.has(y)) raise('ValueError', `terrace ${y} already has a barrel. lift(${y}) first`); r.spend(4); s.put.set(y, x); s.n++; move(y); return null },
        lift: (_v, [a]) => { on('lift'); const y = row(a); if (!w().put.has(y)) raise('ValueError', `there is no barrel on terrace ${y}`); r.spend(2); w().put.delete(y); move(); return null },
        safe: () => { on('safe'); r.spend(3); return !clash(w().put).size },
        approve: (_v, [h]) => { const l = r.held(h, 'approve'), s = w(); if (s.on !== l) raise('ValueError', 'the table shows a different hillside. Call lay_out(letter) and place its barrels first'); r.spend(10); const none = Array.from({ length: s.size }, (_, i) => i).find(i => !s.put.has(i)); return end(l, none !== undefined ? `permit ${l.h.at.id} was signed with no barrel on terrace ${none}` : clash(s.put).size ? `permit ${l.h.at.id} was signed with two barrels in line` : '') },
        refuse: (_v, [h]) => { const l = r.held(h, 'refuse'); r.spend(10); return end(l, w().can.get(l).ok ? `permit ${l.h.at.id} was refused, but a safe layout exists` : '') },
      };
    },
    view: r => { const s = r.world, n = s.size, v = new Array(n * n).fill(5); if (s.open.length) { const b = clash(s.put); s.open.forEach((o: number[], y: number) => o.forEach(x => v[y * n + x] = 0)); for (const [y, x] of s.put) v[y * n + x] = b.has(y) ? 3 : y === s.last ? 2 : 1 } return [{ kind: 'grid', label: s.on ? `Hillside ${s.on.h.at.id}: ${s.put.size} of ${n} barrels, ${s.n} placed so far` : 'The model table', w: n, v }, { kind: 'line', label: 'Barrels on the table after each move', v: s.deep.slice(), max: n }, { kind: 'bars', label: 'Barrels placed for each of the last permits', v: s.tries.slice(), bad: s.bad.slice() }] },
    hints: ['Watch the model table. Two barrels already stand in line, and the code still fills every other terrace, again and again.', 'Once two barrels stand in line, can anything you add later make the layout safe? So when is the first moment worth looking?', 'Looking early is enough for Midnight. In The rush, watch the line that shows how many barrels are on the table. It climbs, fails at the same narrow terrace, and climbs again. Which terrace would you settle first?', 'def fill(letter, order, i):\n    if i == len(order):\n        return True\n    row = order[i]\n    for col in letter.open[row]:\n        place(row, col)\n        if ... and fill(letter, order, i + 1):\n            return True\n        lift(row)\n    return False\n\n# order holds every terrace once. Which one comes first?'],
    card: { name: 'Backtracking with pruning', plain: 'Build an answer one choice at a time. As soon as it cannot work, undo the last choice and try the next one. Start with the choice that has the fewest options.', work: 'The package installer pip goes back and tries another version when two packages disagree. Timetables, Sudoku solvers and many regular expression engines search the same way. Pruning cuts most of the tree, but the worst case still grows exponentially.', practise: 'LeetCode 51 N-Queens, 39 Combination Sum, 79 Word Search, 37 Sudoku Solver', say: 'The set of safe layouts does not depend on the order of the terraces. So why does the order change the time so much?', twist: 'After each barrel, count the safe places left on every empty terrace, and go to the smallest next. How many barrels does that save?' },
    found: ['At noon the hill says one deep word. When the dust is gone there is a road where there was none.', '"Clean blast. Behind the rock: a stone stair. It goes down, toward your office. I did not follow it. My lamp was low and the air was warm. W. T."'],
  },
  {
    id: 'broken-map', place: 'network', title: 'The broken map', job: 'Say which villages are connected right now', need: [1, .98, .98], sizes: ['12 villages, 30 letters', '120 villages, 350 letters', '1,500 villages, 4,000 letters'], par: 59334,
    brief: ['The storm has washed the roads off Marrow\'s map. The menders open them again one by one, and between their news people ask: can I get from here to there yet?', 'A letter with letter.kind == \'road\' says that the road between villages letter.a and letter.b is open. Use draw(letter). A letter with letter.kind == \'ask\' wants True or False: are letter.a and letter.b connected by open roads, over any number of villages? Use answer(letter, value). An answer must be true for the moment the letter arrived, so work in order.', 'Every village also has one wooden signpost with room for one village number. Tonight each post shows its own village. Nobody has decided what the posts are for.'],
    calls: [...W, ['VILLAGES', 'free', 'How many villages there are, numbered from 0'], ['draw(letter)', '5 ticks', 'Draw the new road on the map and finish the letter'], ['answer(letter, value)', '5 ticks', 'True if the two villages are connected now'], ['roads_from(v)', '1 tick, and 1 a road', 'The villages one road away from v on the map'], ['read_post(v)', '1 tick', 'The number on the signpost of village v'], ['turn_post(v, n)', '1 tick', 'Write a new number on the signpost of village v']],
    start: `# Walks the map from letter.a until it meets letter.b.\nfrom collections import deque\n\ndef connected(a, b):\n    seen = {a}\n    queue = deque([a])\n    while queue:\n        v = queue.popleft()\n        if v == b:\n            return True\n        for n in roads_from(v):\n            if n not in seen:\n                seen.add(n)\n                queue.append(n)\n    return False\n\nwhile is_open():\n    wait()\n    letter = take()\n    if letter.kind == 'road':\n        draw(letter)\n    else:\n        answer(letter, connected(letter.a, letter.b))\n`,
    setup(r, w) {
      const V = [12, 120, 1500][w], asks = [18, 230, 2500][w], R = [2, 3, 3][w], g = [90, 70, 42][w];
      const id = shuffle(Array.from({ length: V }, (_, i) => i), r.rnd), reg: number[][] = Array.from({ length: R }, () => []); let nx = 0; for (const q of reg) q.push(id[nx++]);
      // Each town grows outward from its first village. The towns join up late in the night.
      const roads: [number, number][] = [], turn = (a: number, b: number): [number, number] => r.rnd() < .5 ? [a, b] : [b, a], up = new Map<number, number>(), stop = V - Math.floor(V * .06);
      while (nx < stop) { const q = reg[Math.floor(r.rnd() * R)], a = q[Math.max(0, q.length - 1 - Math.floor(r.rnd() * Math.min(q.length, 12)))], b = id[nx++]; q.push(b); up.set(b, a); roads.push(turn(a, b)); if (r.rnd() < .1 && q.length > 3) roads.push(turn(q[Math.floor(r.rnd() * q.length)], b)) }
      const join = Math.floor(roads.length * .8); for (let i = 1; i < R; i++) roads.splice(join + Math.floor((roads.length - join) * i / R), 0, turn(reg[i - 1][0], reg[i][0]));
      const par = Array.from({ length: V }, (_, i) => i), find = (x: number) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x }, total = roads.length + asks; let ri = 0, t = 0;
      for (let i = 0; i < total; i++) {
        const road = Math.floor(r.rnd() * 40);
        if (ri < 2 || (ri < roads.length && r.rnd() < (roads.length - ri) / (total - i))) { const [a, b] = roads[ri++]; par[find(a)] = find(b); const l = r.letter(t, t + 4000, road, { kind: 'road', a, b }); (r.world.isRoad ??= new Set()).add(l) }
        else { const q = reg[Math.floor(r.rnd() * R)], old = Math.floor(r.rnd() * r.rnd() * q.length), a = r.rnd() < .5 ? q[old] : q[Math.floor(r.rnd() * q.length)], p = r.rnd() < .7 ? q : reg[Math.floor(r.rnd() * R)]; let b = p[Math.floor(r.rnd() * p.length)]; if (b === a) b = id[V - 1]; question(r, t, t + 4000, road, { kind: 'ask', a, b }, find(a) === find(b)) }
        t += 1 + gap(r, g);
      }
      // Where the first 40 villages stand on the board: each one near the village it grew from, away from the others.
      const at = new Map<number, number[]>(); id.slice(0, 40).forEach((v, i) => { const p = at.get(up.get(v)!); let best = [.5, .5], far = -1; for (let k = 0; k < 24; k++) { const a = r.rnd() * 6.283, d = .1 + r.rnd() * .06, q = i < R ? [(i + .5) / R, .5] : p ? [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * 1.3] : [r.rnd(), r.rnd()], c = [Math.min(.97, Math.max(.03, q[0])), Math.min(.95, Math.max(.05, q[1]))], m = Math.min(1, ...[...at.values()].map(o => Math.hypot(o[0] - c[0], o[1] - c[1]))); if (m > far) { far = m; best = c } } at.set(v, best) });
      Object.assign(r.world, { V, at, near: new Map<number, number[]>(), post: Array.from({ length: V }, (_, i) => i), walked: new Set<number>(), steps: 0, hist: [] as number[], used: false }); r.dawn = t + 8000;
    },
    consts: r => ({ VILLAGES: r.world.V }),
    api: r => {
      const w = () => r.world, v = (x: Val, what = 'the village') => int(x, what, 0, w().V - 1), walk = (n: number) => { if (w().fresh) { w().walked = new Set(); w().fresh = false } w().walked.add(n); w().steps++; if (r.ev.length < 40000) r.emit('sign', { road: n % 40 }) }, done = answer(r, 5);
      return {
        draw: (_vm, [h]) => { const l = r.held(h, 'draw'), { a, b } = l.h.at; if (!w().isRoad.has(l)) raise('ValueError', 'this letter asks a question. Use answer(letter, True) or answer(letter, False)'); r.spend(5); for (const [p, q] of [[a, b], [b, a]]) { const s = w().near.get(p); if (s) s.push(q); else w().near.set(p, [q]) } r.deliver(l, l.road); r.emit('link', { road: a % 40, n: b % 40 }); w().steps = 0; w().fresh = true; return null },
        answer: (vm, [h, x]) => { const l = r.held(h, 'answer'); if (w().isRoad.has(l)) raise('ValueError', 'this letter brings a new road. Use draw(letter)'); bit(x, 'answer'); done(vm, [h, x]); w().hist.push(w().steps); if (w().hist.length > 60) w().hist.shift(); w().steps = 0; w().fresh = true; return null },
        roads_from: (_vm, [x]) => { const n = v(x), a = w().near.get(n) ?? []; r.spend(1 + a.length); walk(n); return new List(a.slice()) },
        read_post: (_vm, [x]) => { const n = v(x); r.spend(1); walk(n); return w().post[n] },
        turn_post: (_vm, [x, y]) => { const n = v(x), to = v(y, 'the number on the post'); r.spend(1); w().steps++; w().post[n] = to; w().used = true; return null },
      };
    },
    view: r => {
      const w = r.world, ids: number[] = [...w.at.keys()], at = new Map(ids.map((v, i) => [v, i])), edges: { a: number; b: number; s: 0 | 2 }[] = [];
      for (const v of ids) for (const n of w.near.get(v) ?? []) if (v < n && at.has(n)) edges.push({ a: at.get(v)!, b: at.get(n)!, s: w.walked.has(v) && w.walked.has(n) ? 2 : 0 });
      const v: Panel[] = [{ kind: 'graph', label: `The map${w.V > 40 ? `, 40 of ${w.V} villages` : ''}. Lit: walked for the last question`, nodes: ids.map(k => ({ x: w.at.get(k)[0], y: w.at.get(k)[1], name: String(k), s: w.walked.has(k) ? 2 : w.near.has(k) ? 1 : 0 })), edges }];
      if (w.used) {
        // Follow the posts from ten villages, the walk drawn upward. A long walk shows its first four steps and its end.
        const put = new Map<number, number>(), nodes: { x: number; y: number; name: string; s: 0 | 1 | 2 | 3 | 4 }[] = [], es: { a: number; b: number; s: 0 | 3 }[] = []; let most = 0;
        const add = (k: number, x: number, y: number, s: 0 | 4) => { if (!put.has(k)) { put.set(k, nodes.length); nodes.push({ x, y, name: String(k), s }) } return put.get(k)! };
        ids.slice(0, 10).forEach((k, i) => { const x = (i + .5) / 10; let c = k, d = 0; const way = [k]; while (w.post[c] !== c && d < w.V) { c = w.post[c]; d++; if (d < 5) way.push(c) } most = Math.max(most, d); let a = -1; way.forEach((q, h) => { const b = add(q, x, q === c ? .06 : .95 - h * .17, q === c ? 4 : 0); if (a >= 0 && a !== b && !es.some(e => e.a === a && e.b === b)) es.push({ a, b, s: 0 }); a = b }); if (d >= 5) es.push({ a, b: add(c, x, .06, 4), s: 3 }) });
        v.push({ kind: 'graph', label: `Where the posts of ten villages lead. Longest walk: ${most}`, nodes, edges: es });
      }
      v.push({ kind: 'line', label: 'Villages visited for each question', v: w.hist.slice() }); return v;
    },
    hints: ['For every question the lamp walks through a whole town again. The towns grow all night, so every answer costs more than the last.', 'Nobody asks for the way. They ask only if two villages belong together. What could all villages of one group agree on, so that comparing two of them is quick?', 'Let each post point to another village of the same group, until one village points to itself. Follow the posts from both villages. The same end means the same group, and a new road only has to join two ends. If the lines of posts grow long, remember that you have just walked one. What do you know now that those posts do not?', 'def head(v):\n    end = v\n    while read_post(end) != end:\n        end = read_post(end)\n    # walk from v to end once more\n    # what should each post on the way say from now on?\n    ...\n    return end\n\n# road: join the two heads, then draw(letter)\n# ask:  compare the two heads'],
    card: { name: 'Union-find (disjoint sets)', plain: 'Every group has one head. Each member points toward it, and every walk to the head makes the next walk shorter.', work: 'Finding accounts that belong to the same person, joining touching pixels into one shape, and building the cheapest network with Kruskal\'s algorithm. With short paths and the smaller group always joining the larger one, each step costs almost the same however big the map is.', practise: 'LeetCode 547 Number of Provinces, 684 Redundant Connection, 721 Accounts Merge, 1319 Number of Operations to Make Network Connected', say: 'You could run a search for every question. When is that good enough, and when do you need this instead?', twist: 'Now the roads only close, one by one, and the posts cannot forget a join. If you had the whole night written down, what would happen if you read it backwards?' },
    found: ['The map is whole again, except for one line.', 'The menders went to look for the road that only Marrow drew. At the place where all roads cross, where it should begin, they found a crack in the ground, as wide as a hand. The air that comes out is warm.'],
  },
  {
    id: 'the-flood', place: 'network', title: 'The flood', job: 'Send each letter while there is still a dry way', need: [.95, .95, .95], sizes: ['10 junctions, 60 letters', '30 junctions, 500 letters', '60 junctions, 2,000 letters'], par: 899890, boss: true, storm: .8, words: ['Safe', 'Late or lost', 'Still waiting'],
    brief: ['The river is back, and this time it wants the whole valley. Water starts at the leaks and crosses one road every TIDE ticks, in every direction. A junction that is under water stays under water. The post office, junction 0, stands on a hill. The water runs around it and it stays dry.', 'Each letter is for junction letter.to. A courier leaves at once and walks alone while you go on working. On the whole route, the courier must reach each junction before the water does. Wren hears the banks crack early, so leaks() can list a leak before it opens, and new ones are reported during the night.', 'If there is no dry way left, keep(letter) puts it on the high shelf. That is right for a letter that had no chance when it came. A letter that could still travel, or that waited on your floor until the water cut it off, counts as lost. You have built every part of this before.'],
    calls: [...W, ['JUNCTIONS', 'free', 'How many junctions there are. Junction 0 is the post office'], ['TIDE', 'free', 'Ticks the water needs to cross one road'], ['clock()', 'free', 'The tick it is now'], ['roads_from(j)', '1 tick, and 1 a road', 'A list of (junction, ticks to walk there)'], ['leaks()', '3 ticks', 'A list of (junction, tick the water starts there)'], ['send(letter, route)', '400 ticks', 'A courier leaves now. route is a list of junctions, from 0 to letter.to'], ['keep(letter)', '10 ticks', 'Put it on the high shelf until the water is gone']],
    start: `# Shortest way by number of roads, letters in the order they come.\nfrom collections import deque\n\ndef find_route(goal):\n    came = {0: None}\n    queue = deque([0])\n    while queue:\n        j = queue.popleft()\n        for n, ticks in roads_from(j):\n            if n not in came:\n                came[n] = j\n                queue.append(n)\n    route = []\n    while goal is not None:\n        route.append(goal)\n        goal = came[goal]\n    route.reverse()\n    return route\n\nwhile is_open():\n    wait()\n    letter = take()\n    send(letter, find_route(letter.to))\n`,
    setup(r, w) {
      const V = [10, 30, 60][w], n = [60, 500, 2000][w], T = n * [1300, 800, 800][w], hops = [3, 4, 4][w], TIDE = Math.round(T / hops);
      const x = valley(VALLEYS[w][Math.floor(r.rnd() * VALLEYS[w].length)], V, n, T, TIDE, [1, 3, 4][w], [T / 16, T / 32, T / 40][w])!; for (const [at, to] of x.post) { const l = r.letter(at, 1e9, to % 40, { to }); delete l.h.at.due }
      Object.assign(r.world, x, { V, T, TIDE, route: [] as number[], bad: -1, slip: '', back: [] as number[], late: T * .025 });
      r.dawn = T * 1.25;
    },
    consts: r => ({ JUNCTIONS: r.world.V, TIDE: r.world.TIDE }),
    api: r => {
      const w = () => r.world, now = () => r.vm.now, known = () => w().leaks.filter((x: number[]) => x[2] <= now());
      const water = () => { const k = known().length; if (k !== w().k) { w().k = k; w().wet = floods(w().near, w().leaks.slice(0, k), w().TIDE) } return w().wet as number[] };
      const rise = () => { const f = water(); let k = 0; f.forEach((t, j) => { if (t <= now()) { k++; if (!w().blue.has(j)) { w().blue.add(j); r.emit('flood', { road: j % 40 }) } } }); w().back.push(r.nextL - r.good - r.late - r.lost); if (w().back.length > 80) w().back.shift() };
      const gone = (l: any, why: string, late = false) => { l.state = 'gone'; if (late) r.late++; else r.lost++; r.blame(why); r.emit('lost', { road: l.road }); return null };
      return {
        clock: () => now(),
        roads_from: (_v, [x]) => { const j = int(x, 'the junction', 0, w().V - 1), a = w().near[j]; r.spend(1 + a.length); return new List(a.map((q: number[]) => new Tuple(q.slice()))) },
        leaks: () => { r.spend(3); return new List(known().map((x: number[]) => new Tuple([x[0], x[1]]))) },
        send: (vm, [h, x]) => {
          const l = r.held(h), a = rows(x, 'send', 'junctions', vm).map(q => int(q, 'a junction', 0, w().V - 1)), to = l.h.at.to;
          if (a[0] !== 0) raise('ValueError', 'a route starts at junction 0, the post office'); if (a[a.length - 1] !== to) raise('ValueError', `this route ends at junction ${a[a.length - 1]}, but the letter is for ${to}`);
          const ln = a.slice(1).map((j, i) => (w().near[a[i]].find((q: number[]) => q[0] === j) ?? raise('ValueError', `there is no road from ${a[i]} to ${j}`))[1]);
          r.spend(400); rise(); const f = water(); let t = now(); w().route = a; w().bad = -1; w().slip = '';
          for (let i = 0; i < ln.length; i++) { t += ln[i]; if (t >= f[a[i + 1]]) { w().bad = a[i + 1]; return gone(l, `the courier with letter ${l.h.at.id} reached junction ${a[i + 1]} at tick ${t}, but the water was there from tick ${f[a[i + 1]]}`) } }
          r.deliver(l, l.road); return null;
        },
        keep: (_v, [h]) => {
          const l = r.held(h, 'keep'), to = l.h.at.to; r.spend(10); rise(); w().route = []; w().bad = -1; w().slip = '';
          if (arrivals(w().near, water(), now())[to] < Infinity) { w().slip = `Junction ${to} could still be reached`; return gone(l, `letter ${l.h.at.id} was kept, but a dry way to junction ${to} was still open`) }
          if (w().cut[to] > l.at + w().late) { w().slip = `Letter ${l.h.at.id} waited too long. Junction ${to} is cut off`; return gone(l, `letter ${l.h.at.id} waited until the water cut off junction ${to}`, true) }
          r.good++; r.emit('back', { n: 1 }); return null;
        },
      };
    },
    view: r => {
      const w = r.world, t = r.vm.now, on = new Set<number>(w.route), wait = new Array(w.V).fill(0); for (let i = 0; i < r.nextL; i++) if (r.L[i].state !== 'gone') wait[r.L[i].h.at.to]++;
      const wet = (j: number) => (w.wet?.[j] ?? Infinity) <= t, way = new Set(w.route.slice(1).map((j: number, i: number) => Math.min(j, w.route[i]) * 100 + Math.max(j, w.route[i])));
      return [
        { kind: 'graph', label: w.bad >= 0 ? `The last courier met the water at junction ${w.bad}` : w.slip ? w.slip : `Water at ${w.wet.filter((x: number) => x <= t).length} of ${w.V} junctions, and the last courier`, nodes: w.pos.map(([x, y]: number[], j: number) => ({ x, y, name: j ? String(j) : 'office', s: j === w.bad || wet(j) ? 3 : on.has(j) ? 2 : j ? 0 : 1 })), edges: w.edges.map(([a, b, n]: number[]) => ({ a, b, w: n, s: way.has(a * 100 + b) ? 2 : wet(a) || wet(b) ? 3 : 0 })) },
        { kind: 'bars', label: 'Letters waiting for each junction. Marked: the water is there', v: wait, bad: wait.map((_, j) => j).filter(wet) },
        { kind: 'line', label: 'Letters still in the office', v: w.back.slice() },
      ];
    },
    hints: ['Read why the first courier was lost. Was the junction wet when the courier left, or did the water get there during the walk?', 'You can know now when each junction will be wet. Start at the leaks and walk outward, one TIDE for each road. What must you do again when leaks() grows?', 'The fewest roads is not the fewest ticks, and a way is good only if every arrival is earlier than the water. One search from the office answers for all junctions, so do not search again for every letter. How long does an old answer stay true? The water never goes back, so a junction with no dry way now will not get one later. And with half the post on the floor, which letter cannot wait?', '# wet[j]: the tick the water reaches junction j, from all leaks\n# survey(): a heap of (arrival tick, junction), starting now at 0\n#     skip a junction that is wet by the time you get there\n#     remember where you came from, and the last tick this way still works\n# loop:\n#     more leaks? work out wet and survey again\n#     pick up everything, most urgent junction first\n#     is this way too old? survey again\n#     no way at all? keep it. Otherwise send it'],
    card: { name: 'Routing on a changing map', plain: 'Forecast the danger with one search, plan around it with a second, and spend your time on the work that runs out first.', work: 'Delivery and evacuation planning, and networks that lose links. Many services have the same shape: keep a plan, notice when it is out of date, and build it again only then. Here the water crosses every road in the same time, long or short, and every leak is announced. Real floods are less polite.', practise: 'LeetCode 2258 Escape the Spreading Fire, 778 Swim in Rising Water, 743 Network Delay Time, 994 Rotting Oranges', say: 'You kept an old plan instead of searching for every letter. How did you know it was still safe to use?', twist: 'Now the water can also fall. A courier may do better by waiting at a dry junction. Which part of your search stops being true?' },
    found: ['In the morning the valley is a lake with lamps standing in it. The letters are dry.', '"All night the river stood over that crack at the crossing, and not one drop went in. I put my ear to the stones at your door. Something is running down there, and it is not water. W. Tallow"', 'The flood has moved the big shelf under the stairs. Behind it stand the old account books of the valley. The margins are full of small, neat notes, signed I. Quill.'],
  },
];
