import { Deque, Dict, List, PSet, Tuple, View, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { shuffle, gap, int, js, py, question, answer, W } from '../kit.ts';

type S = 0 | 1 | 2 | 3 | 4;
type Pic = Extract<Panel, { kind: 'graph' }>;
const pick = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
const some = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const keep = (a: any[], x: any, n: number) => { a.push(x); if (a.length > n) a.shift() };
const rows = (a: (number | boolean)[][]) => new List(a.map(x => new Tuple(x)));
/** The whole numbers in anything list-like, or a clear error. */
const wholes = (x: Val, what: string, top: number): number[] => {
  const v = x instanceof View ? [...x.d.m.values()].map(e => js(e[x.k === 'values' ? 1 : 0])) : js(x), a = v instanceof Map ? [...v.keys()] : v; if (!Array.isArray(a)) raise('TypeError', `${what} must be a list of landings, not ${typeName(x ?? null)}`);
  return a.slice(0, 5000).map((y: Val) => Array.isArray(y) ? raise('TypeError', `every landing in ${what} must be a whole number, not a list`) : int(y, `every landing in ${what}`, 0, top));
};
/** Ticks since the last letter was finished, for the bars on the board. */
const lap = (r: Run) => { const now = r.vm.now - r.waited, d = now - r.world.from; r.world.from = now; return d };

// ---------- paid-to-walk: a road is [from, to, toll] ----------
type Road = [number, number, number];
type Hill = { n: number; roads: Road[]; at: number[][]; start: number; goal: number; dist: number[]; way: number[]; loop: number[] | null; toll: Map<number, number>; far: Set<number> };
const reach = (n: number, e: number[][], s: number) => { const to: number[][] = Array.from({ length: n }, () => []); for (const x of e) to[x[0]].push(x[1]); const from = new Map([[s, -1]]), q = [s]; for (const x of q) for (const y of to[x]) if (!from.has(y)) { from.set(y, x); q.push(y) } return from };
const back = (from: Map<number, number> | number[], x: number) => { const w = [x]; while ((x = from instanceof Map ? from.get(x)! : from[x]) >= 0) w.push(x); return w.reverse() };
/** Cheapest ways from s when a road may pay, and a loop that pays on every round if s can walk into one. */
const cheapest = (n: number, roads: Road[], s: number | null) => {
  const dist = Array(n).fill(s === null ? 0 : Infinity), from: number[] = Array(n).fill(-1); if (s !== null) dist[s] = 0; let x = -1;
  for (let k = 0; k < n; k++) { x = -1; for (const [a, b, t] of roads) if (dist[a] + t < dist[b] - 1e-9) { dist[b] = dist[a] + t; from[b] = a; x = b } if (x < 0) return { dist, from, loop: null } }
  for (let k = 0; k < n; k++) x = from[x]; const loop = [x]; for (let y = from[x]; y !== x; y = from[y]) loop.push(y); return { dist, from, loop: loop.reverse() };
};
/** What closing each landing for ever gives. Right only if no road pays. */
const closing = (n: number, roads: Road[], s: number, goal: number) => { const d = Array(n).fill(Infinity), shut = new Set<number>(); d[s] = 0; for (; ;) { let x = -1; for (let i = 0; i < n; i++) if (!shut.has(i) && d[i] < Infinity && (x < 0 || d[i] < d[x])) x = i; if (x < 0) return d[goal]; shut.add(x); for (const [a, b, t] of roads) if (a === x && !shut.has(b)) d[b] = Math.min(d[b], d[a] + t) } };
/** kind 0: a cheapest way exists. 1: a loop that pays lies on the way. 2: there is one too, but nobody can get to it from the start. */
const hill = (r: Run, w: number, kind: number): Hill => {
  const C = [3, 5, 9][w], R = [3, 4, 5][w], n = C * R;
  const hard = w > 0 && r.rnd() < .65;
  for (; ;) {
    const id = shuffle(Array.from({ length: n }, (_, i) => i), r.rnd), at: number[][] = [], high = id.map(() => pick(r, 0, 25)); let roads: Road[] = [];
    for (let i = 0; i < n; i++) at[id[i]] = [((i % C) + .5 + (r.rnd() - .5) * .3) / C, (Math.floor(i / C) + .5 + (r.rnd() - .5) * .3) / R];
    const toll = (a: number, b: number) => w ? pick(r, 0, 10) + high[a] - high[b] : pick(r, 1, 20), add = (a: number, b: number) => { if (r.rnd() < .5) [a, b] = [b, a]; const u = r.rnd(); if (u < .85) roads.push([a, b, toll(a, b)]); if (u < .22) roads.push([b, a, toll(b, a)]) };
    for (let i = 0; i < n; i++) { const x = i % C, y = Math.floor(i / C); if (x + 1 < C) add(id[i], id[i + 1]); if (y + 1 < R) { add(id[i], id[i + C]); if (x + 1 < C) add(id[i], id[i + C + 1]); if (x) add(id[i], id[i + C - 1]) } }
    const start = id[pick(r, 0, R - 1) * C], goal = id[pick(r, 0, R - 1) * C + C - 1]; if (!reach(n, roads, start).has(goal)) continue;
    if (kind) {
      const far = reach(n, roads, start), home = reach(n, roads.map(([a, b]) => [b, a]), goal), e = some(r, roads), ring = back(reach(n, roads, e[1]), e[0]); if (ring[0] !== e[1] || ring.length < 4 || ring.length > 9) continue;
      const on = new Set(ring), next = new Map(ring.map((x, i) => [x, ring[(i + 1) % ring.length]]));
      if (kind === 1 ? !(far.has(e[0]) && home.has(e[0])) || on.has(start) : on.has(start) || on.has(goal)) continue; if (kind === 2) roads = roads.filter(([a, b]) => on.has(a) || !on.has(b));
      const own = roads.filter(([a, b]) => next.get(a) === b), sum = own.reduce((s, x) => s + x[2], 0), k = sum + pick(r, 1, 4); for (let i = 0; i < k; i++) own[i % own.length][2]--;
    }
    shuffle(roads, r.rnd); const { dist, from, loop } = cheapest(n, roads, start), far = new Set(reach(n, roads, start).keys()); if (!far.has(goal) || !!loop !== (kind === 1)) continue; if (kind === 2 && !cheapest(n, roads, null).loop) continue;
    const way = loop ? [] : back(from, goal); if (!loop && (way.length < [3, 4, 6][w] || (hard && closing(n, roads, start, goal) === dist[goal]))) continue;
    return { n, roads, at, start, goal, dist, way, loop, toll: new Map(roads.map(([a, b, t]) => [a * 100 + b, t])), far };
  }
};
const pays = (h: Hill, loop: number[]) => loop.reduce((s, x, i) => s + h.toll.get(x * 100 + loop[(i + 1) % loop.length])!, 0);
const totals = (h: Hill, way: number[]) => { let s = 0; return [0, ...way.slice(1).map((x, i) => s += h.toll.get(way[i] * 100 + x) ?? 0)] };

// ---------- how-much-through: a pipe is [from, to, width] ----------
type Net = { n: number; pipes: Road[]; at: number[][]; width: Map<number, number>; run: Map<number, number>; most: number; through: number; people: boolean; last: number[] };
/** Room left in a step, against a pipe too: there it is the water that can be taken back. */
const room = (g: { width: Map<number, number>; run: Map<number, number> }, a: number, b: number) => g.width.has(a * 100 + b) ? g.width.get(a * 100 + b)! - g.run.get(a * 100 + b)! : g.run.get(b * 100 + a) ?? 0;
const shift = (g: Net | { width: Map<number, number>; run: Map<number, number> }, way: number[], x: number) => way.slice(1).forEach((b, i) => { const a = way[i], k = a * 100 + b, f = g.run; if (g.width.has(k)) f.set(k, f.get(k)! + x); else f.set(b * 100 + a, f.get(b * 100 + a)! - x) });
/** A way from 0 to the end where every step has room, or the landings that can be reached. undo: water may be taken back. */
const open = (n: number, pipes: Road[], g: { width: Map<number, number>; run: Map<number, number> }, undo: boolean) => { const e: number[][] = []; for (const [a, b] of pipes) { if (room(g, a, b) > 0) e.push([a, b]); if (undo && g.run.get(a * 100 + b)! > 0) e.push([b, a]) } const from = reach(n, e, 0); return { from, way: from.has(n - 1) ? back(from, n - 1) : null } };
const fill = (n: number, pipes: Road[], undo: boolean) => { const g = { width: new Map(pipes.map(([a, b, w]) => [a * 100 + b, w])), run: new Map(pipes.map(([a, b]) => [a * 100 + b, 0])) }; let t = 0; for (; ;) { const { way, from } = open(n, pipes, g, undo); if (!way) return { t, from, g }; const x = Math.min(...way.slice(1).map((b, i) => room(g, way[i], b))); shift(g, way, x); t += x } };
const net = (r: Run, w: number, people: boolean): Net => {
  const hard = r.rnd() < [.7, .25, .7][w];
  for (; ;) {
    const K = [3, 8, 13][w], sizes = people ? [K, K] : [[2, 2], [4, 4, 4], [6, 6, 6, 6]][w], n = 2 + sizes.reduce((a, b) => a + b, 0), id = shuffle(Array.from({ length: n - 2 }, (_, i) => i + 1), r.rnd), at: number[][] = []; at[0] = [0, .5]; at[n - 1] = [1, .5]; let k = 0;
    const rowsOf = sizes.map((s, x) => Array.from({ length: s }, (_, y) => { const v = id[k++]; at[v] = [(x + 1 + (people ? 0 : (r.rnd() - .5) * .3)) / (sizes.length + 1), (y + .5 + (people ? 0 : (r.rnd() - .5) * .4)) / s]; return v })), pipes: Road[] = [], has = new Set<number>();
    const lo = people ? 1 : [1, 3, 40][w], hi = people ? 1 : [9, 30, 900][w], add = (a: number, b: number, f = 1) => { if (has.has(a * 100 + b) || has.has(b * 100 + a)) return; has.add(a * 100 + b); pipes.push([a, b, people ? 1 : Math.round(pick(r, lo, hi) * f)]) };
    rowsOf[0].forEach(v => add(0, v, 1.6)); rowsOf[rowsOf.length - 1].forEach(v => add(v, n - 1, 1.6));
    rowsOf.forEach((row, x) => { const to = rowsOf[x + 1]; row.forEach((v, y) => { if (to) { const m = people ? pick(r, 1, 3) : pick(r, w ? 2 : 1, 2); for (let j = 0; j < m; j++) add(v, people ? some(r, to) : to[Math.max(0, Math.min(to.length - 1, y + pick(r, -1, 1)))]) } if (!people && y + 1 < row.length && r.rnd() < .35) add(v, row[y + 1]) }) });
    shuffle(pipes, r.rnd); const best = fill(n, pipes, true), first = fill(n, pipes, false); if (!best.t || (w ? hard && first.t === best.t : pipes.some(([a, b, x]) => first.from.has(a) && !first.from.has(b) && first.g.run.get(a * 100 + b) !== x || first.from.has(b) && !first.from.has(a) && first.g.run.get(a * 100 + b)! > 0))) continue;
    const sum = (f: (p: Road) => boolean) => pipes.filter(f).reduce((s, p) => s + p[2], 0); if (w && !people && (best.t === sum(p => p[0] === 0) || best.t === sum(p => p[1] === n - 1))) continue; if (w && people && best.t === K) continue;
    return { n, pipes, at, width: new Map(pipes.map(([a, b, x]) => [a * 100 + b, x])), run: new Map(pipes.map(([a, b]) => [a * 100 + b, 0])), most: best.t, through: 0, people, last: [] };
  }
};
const wall = (g: Net, side: Set<number>) => g.pipes.filter(([a, b]) => side.has(a) && !side.has(b));
const drawNet = (g: Net, label: string, paint: (a: number, b: number) => S, lit: (v: number) => S = () => 0): Pic => ({ kind: 'graph', arrows: true, label, nodes: g.at.map(([x, y], i) => ({ x, y, name: String(i), s: lit(i) })), edges: g.pipes.map(([a, b, w]) => ({ a, b, w, s: paint(a, b) })) });
const steps = (way: number[]) => new Set(way.slice(1).flatMap((b, i) => [way[i] * 100 + b, b * 100 + way[i]]));

// ---------- meet-above: above[i] < i, and above[0] = 0 ----------
/** A few long branches, with short dead ends on them. */
const tree = (r: Run, n: number, branches: number) => { const up = [0], tips = [0]; for (let i = 1; i < n; i++) { const u = r.rnd(); if (tips.length < branches && i > n * .05 && u < branches * 4 / n) { up.push(pick(r, 0, i - 1)); tips.push(i) } else if (u > .9) up.push(pick(r, Math.max(0, i - 60), i - 1)); else { const t = Math.floor(r.rnd() * tips.length); up.push(tips[t]); tips[t] = i } } return up };
const deep = (up: number[]) => { const d = [0]; for (let i = 1; i < up.length; i++) d.push(d[up[i]] + 1); return d };
const meet = (up: number[], d: number[], a: number, b: number) => { while (a !== b) if (d[a] >= d[b]) a = up[a]; else b = up[b]; return a };
const allSteps = (up: number[], d: number[]) => { const n = up.length, size = Array(n).fill(1); for (let i = n - 1; i; i--) size[up[i]] += size[i]; const t = [d.reduce((a, b) => a + b, 0)]; for (let i = 1; i < n; i++) t.push(t[up[i]] + n - 2 * size[i]); return t };
/** The two climbs from a and b to where they meet, and the way from there to the top. Small trees are drawn whole. */
const climbs = (up: number[], d: number[], a: number, b: number, label: string): Pic => {
  const m = meet(up, d, a, b), n = up.length, low = Math.max(1, ...n <= 40 ? d : [d[a], d[b]]);
  if (n <= 40) {
    const leaf = Array(n).fill(0), x0 = Array(n).fill(0), used = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { leaf[i] ||= 1; if (i) leaf[up[i]] += leaf[i] } for (let i = 1; i < n; i++) { x0[i] = x0[up[i]] + used[up[i]]; used[up[i]] += leaf[i] }
    const on = new Set<number>(); for (const s of [a, b]) for (let x = s; x !== m; x = up[x]) on.add(x);
    return { kind: 'graph', label, nodes: up.map((_, i) => ({ x: (x0[i] + leaf[i] / 2) / leaf[0], y: d[i] / low, name: n <= 20 || i === a || i === b || i === m ? String(i) : '', s: (i === m ? 4 : i === a || i === b ? 2 : on.has(i) ? 1 : 0) as S })), edges: up.slice(1).map((p, i) => ({ a: p, b: i + 1, s: (on.has(i + 1) ? 2 : 0) as S })) };
  }
  const nodes: Pic['nodes'] = [], edges: Pic['edges'] = [], leg = (x1: number, d1: number, x2: number, d2: number, s: S, from: number) => { const k = Math.min(9, Math.max(1, Math.abs(d2 - d1))); let p = from; for (let i = 1; i <= k; i++) { nodes.push({ x: x1 + (x2 - x1) * i / k, y: (d1 + (d2 - d1) * i / k) / low, name: '', s: 0 }); edges.push({ a: p, b: nodes.length - 1, s }); p = nodes.length - 1 } return p };
  nodes.push({ x: .5, y: 0, name: 'top 0', s: 0 }); const c = d[m] ? leg(.5, 0, .5, d[m], 0, 0) : 0, ends = [a, b].map((v, i) => d[v] > d[m] ? leg(.5, d[m], i ? .85 : .15, d[v], 2, c) : c);
  ends.forEach((e, i) => { nodes[e].s = 2; nodes[e].name = String([a, b][i]) }); nodes[c].s = 4; nodes[c].name = String(m); return { kind: 'graph', label, nodes, edges };
};

/** The one landing where the ways between three friends cross: the deepest of their three meetings. */
const knot = (up: number[], d: number[], [a, b, c]: number[]) => [meet(up, d, a, b), meet(up, d, b, c), meet(up, d, a, c)].reduce((x, y) => d[y] > d[x] ? y : x);
/** Three friends, their ways to the table, and the landing the player named. Small trees are drawn whole, tall ones with only the ways. */
const supper = (up: number[], d: number[], f: number[], said: number | null, label: string): Pic => {
  const m = knot(up, d, f), n = up.length, paint = (i: number): S => i === m ? 4 : i === said ? 3 : f.includes(i) ? 2 : 0;
  if (n <= 40) { const p = climbs(up, d, f[0], f[1], label), on = new Set<number>(); for (const s of f) for (let a = s, b = m; a !== b;) if (d[a] >= d[b]) { on.add(a); a = up[a] } else { on.add(b); b = up[b] } p.nodes.forEach((q, i) => { q.s = paint(i); q.name = String(i) }); p.edges.forEach((e, i) => e.s = on.has(i + 1) ? 2 : 0); return p }
  // z lives beside or above the other two, x and y meet at the knot.
  const z = f.find((_, i) => meet(up, d, f[(i + 1) % 3], f[(i + 2) % 3]) === m)!, [x, y] = f.filter(v => v !== z), u = meet(up, d, z, m), low = Math.max(1, ...f.map(v => d[v])), nodes: Pic['nodes'] = [], edges: Pic['edges'] = [], at = new Map<number, number>();
  const spot = (v: number, px: number) => { if (!at.has(v)) { at.set(v, nodes.length); nodes.push({ x: px, y: d[v] / low, name: String(v), s: paint(v) }) } return at.get(v)! }, X = (v: number) => nodes[at.get(v)!].x;
  // One leg of the drawing, with a point about every sixth part, and the named landing where it really lies.
  const leg = (hi: number, lo: number, px: number, s: S) => { if (hi === lo) return; let p = spot(hi, px); const x0 = X(hi), all: number[] = []; for (let v = up[lo]; v !== hi; v = up[v]) all.push(v); all.reverse(); const gapOf = Math.ceil((all.length + 1) / 6), mark = said !== null && all.includes(said); for (const [i, v] of [...all, lo].entries()) if (v === lo || (mark && v === said) || (i + 1) % gapOf === 0) { const k = (i + 1) / (all.length + 1), was = nodes.length; const q = spot(v, x0 + (px - x0) * k); if (nodes.length > was && v !== lo && v !== said) nodes[q].name = ''; edges.push({ a: p, b: q, s }); p = q } };
  spot(0, .5); leg(0, u, .5, 0); leg(u, z, .12, 2); leg(u, m, .62, 2); leg(m, x, .42, 2); leg(m, y, .88, 2);
  if (said !== null && !at.has(said)) nodes.push({ x: .28, y: Math.min(1, d[said] / low), name: String(said), s: 3 }); nodes.forEach(q => { if (q.s === 3) q.name = 'you: ' + q.name }); return { kind: 'graph', label, nodes, edges };
};

// ---------- the-deep-stair: seven doors, each with a question that has no name ----------
type Quest = { n: number; data: Val; pairs?: Val; want: number | boolean; draw: (says: string) => Panel };
const SAYS = [
  (n: number) => `There are ${n} goods. (a, b, give, get) in data: somebody gives you 'get' pieces of good b for 'give' pieces of good a. Can you get richer for ever by swapping in a circle? True or False.`,
  (n: number) => `${n} keepers, ${n} doors. (k, d) in data: keeper k has a key for door d. One keeper can watch only one door. How many doors can be watched at the same time?`,
  (n: number) => `${n} landings. (a, b) in data is a passage, open both ways. How many passages must be closed, at least, so that nobody can walk from 0 to ${n - 1}?`,
  () => 'data[x] is the landing above landing x. 0 is the top, and data[0] is 0. For each (a, b) in pairs, count the steps between a and b. How many steps are that in all?',
  (n: number) => `${n} people. (a, b) in data: whatever a hears, a also tells b. How many people must you tell a secret yourself, at least, so that everybody hears it?`,
  (n: number) => `${n} colours, one brush. data[a][b] is the soap you need to wash the brush when b comes right after a. Use each colour once, in any order. How little soap is enough?`,
  (n: number) => `${n} heaps of coal in a row, and data tells how big they are. Two neighbours can become one heap. That costs as many shovels as both hold together. How few shovels make one single heap?`,
];
const ring = (n: number) => Array.from({ length: n }, (_, i) => ({ x: .5 + .5 * Math.cos(i * 2 * Math.PI / n), y: .5 + .5 * Math.sin(i * 2 * Math.PI / n), name: n <= 24 ? String(i) : '', s: 0 as S }));
const swaps = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [4, 9, 22][w], worth = Array.from({ length: n }, () => 1 + r.rnd() * 9), yes = r.rnd() < .7, order = shuffle(Array.from({ length: n }, (_, i) => i), r.rnd), len = Math.min(n, [3, 4, 5][w] + pick(r, 0, 2)), has = new Set<number>(), rate: Road[] = [], data: number[][] = [];
    const add = (a: number, b: number, f: number) => { if (a === b || has.has(a * 100 + b)) return; has.add(a * 100 + b); const q = worth[a] / worth[b] * f, give = Math.round(Math.max(1, 1 / q) * pick(r, 250, 500)), get = Math.floor(give * q); data.push([a, b, give, get]); rate.push([a, b, -Math.log(get / give)]) };
    order.forEach((x, i) => add(x, order[(i + 1) % n], yes && i < len - 1 ? 1.013 : 1 - .012 - r.rnd() * .05)); if (yes) add(order[len - 1], order[0], 1.013); for (let i = 0; i < n * 3; i++) add(pick(r, 0, n - 1), pick(r, 0, n - 1), 1 - .012 - r.rnd() * .05);
    const { loop } = cheapest(n, rate, null); if (!!loop !== yes) continue; const m = new Map(rate.map(([a, b, x]) => [a * 100 + b, x])); if (w && rate.some(([a, b, x]) => order.some(c => (c === a ? x + (m.get(b * 100 + a) ?? 9) : x + (m.get(b * 100 + c) ?? 9) + (m.get(c * 100 + a) ?? 9)) < 0))) continue;
    const at = loop ? new Set(loop.map((x, i) => x * 100 + loop[(i + 1) % loop.length])) : new Set<number>(); shuffle(data, r.rnd);
    return { n, data: rows(data), want: yes, draw: label => ({ kind: 'graph', arrows: true, label: label + (yes ? '. Yellow: a circle that makes you richer' : '. Every circle loses'), nodes: ring(n), edges: data.map(([a, b]) => ({ a, b, s: (at.has(a * 100 + b) ? 2 : 0) as S })) }) };
  }
};
const keepers = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [3, 9, 36][w], data: number[][] = [], keys: number[][] = Array.from({ length: n }, () => []), who: number[] = Array(n).fill(-1), first = new Set<number>(); for (let k = 0; k < n; k++) for (let j = pick(r, 1, 3); j; j--) { const d = pick(r, 0, n - 1); if (!keys[k].includes(d)) { keys[k].push(d); data.push([k, d]) } }
    const ask = (k: number, seen: Set<number>): boolean => keys[k].some(d => !seen.has(d) && (seen.add(d), who[d] < 0 || ask(who[d], seen)) && (who[d] = k, true)); let want = 0; for (let k = 0; k < n; k++) if (ask(k, new Set())) want++;
    let simple = 0; keys.forEach(ds => { const d = ds.find(d => !first.has(d)); if (d !== undefined) { first.add(d); simple++ } }); if (w && simple === want) continue; shuffle(data, r.rnd); const c = Math.min(n, 18), half = [0, 1].flatMap(x => Array.from({ length: c }, (_, i) => ({ x, y: (i + .5) / c, name: n < 10 ? String(i) : '', s: 0 as S })));
    return { n, data: rows(data), want, draw: label => ({ kind: 'graph', label: `${label}. Left: keepers. Yellow: a best plan`, nodes: half, edges: data.filter(([k, d]) => k < c && d < c).map(([k, d]) => ({ a: k, b: c + d, s: (who[d] === k ? 2 : 0) as S })) }) };
  }
};
const passages = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [6, 14, 34][w], h = n / 2, mid = shuffle(Array.from({ length: n - 2 }, (_, i) => i + 1), r.rnd), side = [[0, ...mid.slice(0, h - 1)], [n - 1, ...mid.slice(h - 1)]], data: number[][] = [], has = new Set<number>(), add = (a: number, b: number) => { const k = Math.min(a, b) * 1000 + Math.max(a, b); if (a === b || has.has(k)) return; has.add(k); data.push(r.rnd() < .5 ? [a, b] : [b, a]) };
    for (const g of side) { g.forEach((x, i) => { if (i) add(x, g[pick(r, 0, i - 1)]) }); for (let i = 0; i < h * [.5, 1.3, 1.6][w]; i++) add(some(r, g), some(r, g)); for (let i = 0; i < [1, 3, 4][w]; i++) add(g[0], some(r, g)) } for (let i = [1, 2, 3][w] + pick(r, 0, 1); i; i--) add(some(r, side[0]), some(r, side[1]));
    const g = { width: new Map(data.flatMap(([a, b]) => [[a * 100 + b, 1], [b * 100 + a, 1]] as [number, number][])), run: new Map<number, number>() }, left = new Map(g.width); let want = 0; for (; ;) { const from = reach(n, [...left].filter(x => x[1] > 0).map(([k]) => [Math.floor(k / 100), k % 100]), 0); if (from.has(n - 1)) { want++; back(from, n - 1).forEach((b, i, a) => { if (i) { const x = a[i - 1] * 100 + b, y = b * 100 + a[i - 1]; left.set(x, left.get(x)! - 1); left.set(y, left.get(y)! + 1) } }); continue }
      const deg = (x: number) => data.filter(p => p.includes(x)).length; if (w && want >= Math.min(deg(0), deg(n - 1))) break; shuffle(data, r.rnd); const at: number[][] = []; side.forEach((s, j) => s.forEach((x, i) => { const u = i * 2.4, q = Math.sqrt((i + .3) / h) * .5; at[x] = i ? [.24 + j * .52 + Math.cos(u) * q * .45, .5 + Math.sin(u) * q * .95] : [j, .5] }));
      return { n, data: rows(data), want, draw: label => ({ kind: 'graph', label: `${label}. Yellow: the passages to close`, nodes: at.map(([x, y], i) => ({ x, y, name: i === 0 || i === n - 1 ? String(i) : '', s: (i === 0 || i === n - 1 ? 1 : 0) as S })), edges: data.map(([a, b]) => ({ a, b, s: (from.has(a) !== from.has(b) ? 2 : 0) as S })) }) } }
  }
};
const between = (r: Run, w: number): Quest => {
  const n = [10, 150, 900][w], up = tree(r, n, 3), d = deep(up), pairs = Array.from({ length: [3, 60, 500][w] }, () => [pick(r, 0, n - 1), pick(r, 0, n - 1)]), want = pairs.reduce((s, [a, b]) => s + d[a] + d[b] - 2 * d[meet(up, d, a, b)], 0);
  return { n, data: new List(up), pairs: rows(pairs), want, draw: label => climbs(up, d, pairs[0][0], pairs[0][1], `${label}. Drawn: only the first pair of ${pairs.length}`) };
};
const secret = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [6, 24, 110][w], id = shuffle(Array.from({ length: n }, (_, i) => i), r.rnd), groups: number[][] = []; for (let i = 0; i < n;) { const k = Math.min(n - i, r.rnd() < .45 ? 1 : pick(r, 2, 5)); groups.push(id.slice(i, i + k)); i += k }
    const data: number[][] = [], has = new Set<number>(), add = (a: number, b: number) => { if (a === b || has.has(a * 1000 + b)) return; has.add(a * 1000 + b); data.push([a, b]) }; groups.forEach((g, i) => { if (g.length > 1) g.forEach((x, j) => add(x, g[(j + 1) % g.length])); if (i && r.rnd() < .8) for (let k = pick(r, 1, 2); k; k--) add(some(r, groups[pick(r, Math.max(0, i - 6), i - 1)]), some(r, g)) });
    const told = new Set(data.map(x => x[1])), of = new Map(groups.flatMap((g, i) => g.map(x => [x, i] as [number, number]))), into = new Set(data.filter(([a, b]) => of.get(a) !== of.get(b)).map(x => of.get(x[1]))), heads = groups.filter((_, i) => !into.has(i)).map(g => g[0]), want = heads.length; if (w && (want === n - told.size || want < 2)) continue; shuffle(data, r.rnd);
    const shown = groups.reduce<number[][]>((a, g) => a.flat().length + g.length <= 40 ? [...a, g] : a, []), flat = shown.flat(), at = new Map(flat.map((x, i) => [x, i])), cols = Math.ceil(Math.sqrt(shown.length * 1.8)), lines = Math.ceil(shown.length / cols);
    return { n, data: rows(data), want, draw: label => ({ kind: 'graph', label: `${label}. Yellow: tell these${flat.length < n ? `. Drawn: ${flat.length} of ${n} people` : ''}`, nodes: shown.flatMap((g, i) => g.map((x, j) => ({ x: (i % cols + .5 + (g.length > 1 ? .28 * Math.cos(j * 6.283 / g.length) : 0)) / cols, y: (Math.floor(i / cols) + .5 + (g.length > 1 ? .28 * Math.sin(j * 6.283 / g.length) : 0)) / lines, name: n < 25 ? String(x) : '', s: (heads.includes(x) ? 2 : 0) as S }))), edges: data.filter(([a, b]) => at.has(a) && at.has(b)).map(([a, b]) => ({ a: at.get(a)!, b: at.get(b)!, s: (of.get(a) === of.get(b) ? 1 : 0) as S })) }) };
  }
};
const brush = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [4, 7, 8][w], c = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => a === b ? 0 : pick(r, 2, 60))), all = (1 << n) - 1, best = Array.from({ length: all + 1 }, (_, m) => Array.from({ length: n }, (_, i) => m === 1 << i ? 0 : Infinity)), from = best.map(x => x.map(() => -1));
    for (let m = 1; m <= all; m++) for (let i = 0; i < n; i++) if (best[m][i] < Infinity) for (let j = 0; j < n; j++) if (!(m >> j & 1) && best[m][i] + c[i][j] < best[m | 1 << j][j]) { best[m | 1 << j][j] = best[m][i] + c[i][j]; from[m | 1 << j][j] = i }
    const want = Math.min(...best[all]); if (w && c.some((_, s) => { let t = 0, x = s; const on = new Set([s]); while (on.size < n) { let y = -1; for (let j = 0; j < n; j++) if (!on.has(j) && (y < 0 || c[x][j] < c[x][y])) y = j; t += c[x][y]; x = y; on.add(y) } return t === want })) continue;
    const order: number[] = []; let m = all, i = best[all].indexOf(want); while (i >= 0) { order.unshift(i); const p = from[m][i]; m ^= 1 << i; i = p } return { n, data: new List(c.map(x => new List(x))), want, draw: label => ({ kind: 'bars', label: `${label}. The best order, and the soap for each change`, names: order.slice(1).map((x, i) => `${order[i]} then ${x}`), v: order.slice(1).map((x, i) => c[order[i]][x]) }) };
  }
};
const coal = (r: Run, w: number): Quest => {
  for (; ;) {
    const n = [4, 12, 26][w], v = Array.from({ length: n }, () => pick(r, 1, 60)), sum = [0]; v.forEach(x => sum.push(sum[sum.length - 1] + x)); const best = v.map(() => Array(n).fill(0)), cut = v.map(() => Array(n).fill(0));
    for (let l = 2; l <= n; l++) for (let i = 0; i + l <= n; i++) { const j = i + l - 1; best[i][j] = Infinity; for (let k = i; k < j; k++) { const x = best[i][k] + best[k + 1][j]; if (x < best[i][j]) { best[i][j] = x; cut[i][j] = k } } best[i][j] += sum[j + 1] - sum[i] }
    const want = best[0][n - 1], a = v.slice(); let t = 0; while (a.length > 1) { let i = 0; for (let k = 1; k + 1 < a.length; k++) if (a[k] + a[k + 1] < a[i] + a[i + 1]) i = k; a.splice(i, 2, a[i] + a[i + 1]); t += a[i] } if (w && t === want) continue; const k = cut[0][n - 1];
    return { n, data: new List(v), want, draw: label => ({ kind: 'cells', label: `${label}. The marked and the plain heaps meet last`, v, mark: v.map((_, i) => i).filter(i => i <= k) }) };
  }
};
const DOORS = [swaps, keepers, passages, between, secret, brush, coal];

export const dsxB: Night[] = [
  {
    id: 'paid-to-walk', place: 'network', storm: .3, words: ['Arrived', 'Overpaid, stuck or late', 'In the tray'], bad: r => r.late + r.lost,
    title: 'Paid to walk', job: 'Send each carrier the cheapest way down', need: [1, .95, .95], sizes: ['12 letters, 9 landings, every road costs', '40 letters, 20 landings, some roads pay', '40 letters, 45 landings, and some loops'], par: 761757,
    brief: ['Below the harbour the stair splits into landings, and one-way roads run between them. Most roads have a toll. On others somebody once needed lamp oil carried, so the box on the wall pays whoever walks there. Those roads have a toll below 0.', 'Each letter has a carrier on landing letter.start who must reach letter.goal. letter.roads is a list of (from, to, toll). Call send(letter, path) with a cheapest path: the sum of its tolls must be as low as possible.', 'There is one danger. Carriers love coins. If a carrier can get from the start into a loop that pays on every round, they walk in it for ever and the letter never arrives. Then do not send. Call brick(letter, loop) with the landings of one such loop, in walking order. A loop that nobody can reach from the start harms no one.'],
    calls: [...W, ['send(letter, path)', '10 ticks', 'path is a list of landings from letter.start to letter.goal'], ['brick(letter, loop)', '10 ticks', 'loop is a list of landings, such as [4, 9, 2] for 4 to 9 to 2 and back to 4. This finishes the letter']],
    start: `# Always goes on from the cheapest landing that is not finished yet.
# Nothing can make a finished landing cheaper, so it is never opened again.
from heapq import heappush, heappop

while is_open():
    wait()
    letter = take()
    leaving = {place: [] for place in range(letter.landings)}
    for a, b, toll in letter.roads:
        leaving[a].append((b, toll))
    cost = {letter.start: 0}
    came_from = {}
    finished = set()
    line = [(0, letter.start)]
    while line:
        _, here = heappop(line)
        if here in finished:
            continue
        finished.add(here)
        for there, toll in leaving[here]:
            price = cost[here] + toll
            if there not in finished and (there not in cost or price < cost[there]):
                cost[there] = price
                came_from[there] = here
                heappush(line, (price, there))
    path = [letter.goal]
    while path[-1] != letter.start:
        path.append(came_from[path[-1]])
    path.reverse()
    send(letter, path)
`,
    setup(r, w) {
      const n = [12, 40, 40][w], g = [1200, 12000, 48000][w]; let t = 0; r.world = { hill: new Map(), gap: g, from: 0, laps: [] as number[], pic: null, slow: null };
      const kinds = shuffle(Array.from({ length: n }, (_, i) => w < 2 ? 0 : i % 20 < 9 ? 1 : i % 20 < 13 ? 2 : 0), r.rnd);
      for (let i = 0; i < n; i++) { const h = hill(r, w, kinds[i]), l = r.letter(t, t + g * 6, pick(r, 0, 39), { landings: h.n, start: h.start, goal: h.goal, roads: rows(h.roads) }); r.world.hill.set(l, h); t += 1 + gap(r, g) } r.dawn = t + g * 10;
    },
    api: r => {
      const w = () => r.world;
      const end = (l: Letter, h: Hill, mine: number[], sad: string, note: string, line: number[], best: number[]) => {
        const now = r.vm.now, ok = !sad && now <= l.due; if (sad) { l.state = 'gone'; r.lost++; r.blame(`letter ${l.h.at.id}: ${sad}`); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); keep(w().laps, lap(r), 40);
        if (!ok || !w().pic?.sad) w().pic = { h, id: l.h.at.id, mine, sad: !!sad, note: sad || ok ? note : `right, but ${now - l.due} ticks late`, line, best }; return null;
      };
      const spin = (h: Hill, loop: number[]) => { let s = 0; return [0, ...Array.from({ length: loop.length * 5 }, (_, i) => s += h.toll.get(loop[i % loop.length] * 100 + loop[(i + 1) % loop.length])!)] };
      return {
        send: (_v, [x, p]) => {
          const l = r.held(x), h: Hill = w().hill.get(l), way = wholes(p, 'the path', h.n - 1), sum = totals(h, way), hole = way.findIndex((v, i) => i > 0 && !h.toll.has(way[i - 1] * 100 + v)); r.spend(10); const best = h.loop ? spin(h, h.loop) : totals(h, h.way), paid = sum[sum.length - 1], least = h.dist[h.goal];
          if (way[0] !== h.start || way[way.length - 1] !== h.goal) return end(l, h, way, `the path goes from ${way[0] ?? 'nowhere'} to ${way[way.length - 1] ?? 'nowhere'}, but the carrier wanted to go from ${h.start} to ${h.goal}`, 'Red: your path has the wrong ends', sum, best);
          if (hole > 0) return end(l, h, way, `there is no road from ${way[hole - 1]} to ${way[hole]}. Roads go one way only`, `Red: your path. No road leads from ${way[hole - 1]} to ${way[hole]}`, sum, best);
          if (h.loop) return end(l, h, h.loop.concat(h.loop[0]), `the carrier met a loop that pays ${-pays(h, h.loop)} on every round, and is still walking in it`, `Red: a loop that pays ${-pays(h, h.loop)} on every round. The carrier is still in it`, best, []);
          if (paid > least) return end(l, h, way, `your path costs ${paid}, but the cheapest one costs ${least}`, `Red: yours, ${paid}. Blue: the cheapest, ${least}`, sum, best);
          return end(l, h, way, '', `Yellow: the cheapest way, for ${least}`, sum, best);
        },
        brick: (_v, [x, p]) => {
          const l = r.held(x, 'brick'), h: Hill = w().hill.get(l), a = wholes(p, 'the loop', h.n - 1); if (a.length > 1 && a[0] === a[a.length - 1]) a.pop(); r.spend(10); const ring = a.concat(a.slice(0, 1)), hole = ring.findIndex((v, i) => i > 0 && !h.toll.has(ring[i - 1] * 100 + v)), sum = totals(h, ring), best = h.loop ? spin(h, h.loop) : totals(h, h.way);
          if (a.length < 2) return end(l, h, a, 'a loop needs at least two landings', 'That was no loop', [0], best);
          if (hole > 0) return end(l, h, ring, `that is no loop: there is no road from ${ring[hole - 1]} to ${ring[hole]}`, `Red: your loop is open. No road leads from ${ring[hole - 1]} to ${ring[hole]}`, sum, best);
          if (pays(h, a) >= 0) return end(l, h, ring, `the loop you bricked up costs ${pays(h, a)} on every round. Nobody would stay in it`, `Red: this loop does not pay. A round costs ${pays(h, a)}`, sum, best);
          if (!h.far.has(a[0])) return end(l, h, ring, `nobody can get to that loop from landing ${h.start}. The letter should have been sent`, `Red: a loop nobody can get to from ${h.start}. Blue: the way to send`, sum, best);
          return end(l, h, ring, '', `Yellow: a loop that paid ${-pays(h, a)} on every round, now bricked up`, spin(h, a), []);
        },
      };
    },
    view: r => {
      const w = r.world, late = r.L.find(l => l.state === 'hand' && r.vm.now > l.due), o = w.pic, h: Hill | undefined = late ? w.hill.get(late) : o?.h; if (!h) return [{ kind: 'cells', label: 'No letter has been finished yet', v: [] }];
      const mine = late ? h.loop ? h.loop.concat(h.loop[0]) : [] : o.mine, red: S = late || o.sad ? 3 : 2, a = new Set<number>(mine.slice(1).map((b: number, i: number) => mine[i] * 100 + b)), b = new Set<number>(late || !o.sad || h.loop ? [] : h.way.slice(1).map((b, i) => h.way[i] * 100 + b)), on = new Set<number>([...mine, ...b.size ? h.way : []]);
      const label = late ? h.loop ? `Letter ${late.h.at.id} is still in your hands. Red: here the price falls again in every round` : `Letter ${late.h.at.id} is still in your hands, and it is late` : `Letter ${o.id}, ${h.start} to ${h.goal}. ${o.note}`;
      return [
        { kind: 'graph', arrows: true, label, nodes: h.at.map(([x, y], i) => ({ x, y, name: h.n <= 20 || on.has(i) || i === h.start || i === h.goal ? String(i) : '', s: (i === h.start || i === h.goal ? 1 : 0) as S })), edges: h.roads.map(([p, q, t]) => ({ a: p, b: q, w: t, s: (a.has(p * 100 + q) ? red : b.has(p * 100 + q) ? 4 : 0) as S })) },
        ...late || !o ? [] : [{ kind: 'line', label: h.loop ? 'Coins paid in that loop, five rounds. Below 0 the walk earns' : `Coins paid after each road${o.sad ? '. Dashed: the cheapest way' : ''}. Below 0 the walk earns`, v: o.line.slice(0, 80), ...o.sad && o.best.length ? { v2: o.best.slice(0, 80) } : {} } as Panel],
        { kind: 'bars', label: 'Ticks for your last letters. The line: the usual time until the next one', v: w.laps.slice(), limit: w.gap },
      ];
    },
    hints: ['At Midnight, look at a red way next to a blue one. The blue way goes over a landing that looked expensive, and then over a road that pays. Your program had already finished the landing behind it.', 'A finished landing is only safe if nothing can get cheaper later. With roads that pay, that is no longer true. What if no landing is ever finished, and every road may improve the price at its end again and again?', 'Go through all roads once and call it a round. After round 1, every cheapest way of one road is right. After round 2, every one of two roads. A way without a loop has at most landings - 1 roads. So what does it mean if a price still falls in the round after that? And in which loop do you land if you follow came_from backwards from there, long enough?', "for round in range(letter.landings):\n    changed = None\n    for a, b, toll in letter.roads:\n        if a in cost and ...:\n            cost[b] = ...\n            came_from[b] = a\n            changed = b\n    if changed is None:\n        break            # quiet: every price is right\n\n# If the last round was still not quiet, there is a loop.\n# 'changed' may stand behind the loop, not in it.\n# Walk back letter.landings times first. Then you are in it."],
    card: { name: 'Bellman-Ford and negative cycles', plain: 'Offer every road again and again. After n - 1 rounds all cheapest ways are found. If a price still falls in round n, a loop on the way pays for ever, and there is no cheapest way.', work: 'Dijkstra is faster, but it is only right when no road pays. Traders look for loops in exchange rates like this: take -log(rate) as the toll, and a circle of swaps that ends with more than it began becomes a loop below 0. In real markets fees, the gap between buying and selling price, and faster people eat most of those loops. Old network routers (RIP) also pass prices from neighbour to neighbour in rounds.', practise: 'CSES problem set: High Score and Cycle Finding. LeetCode 787 Cheapest Flights Within K Stops (rounds with a limit), 743 Network Delay Time', say: 'Somebody wants to add 100 to every toll, so that none is below 0, and then run Dijkstra. Why does that choose the wrong way?', twist: 'Tonight every loop on the way could also lead to the goal. If a loop can be reached but no road leads from it to the goal, the cheapest way to the goal still exists. Which extra search do you need? And Johnson adds a different number at every landing, so that it cancels out along each way. Which numbers work?' },
    found: ['In the morning the boxes on the walls are lighter by a few coins, and nobody is walking in circles.', 'Behind one of the bricked-up loops you find a pair of boots, worn down on the left side only. Whoever wore them must have turned left for a very long time.'],
  },
  {
    id: 'how-much-through', place: 'river', storm: .5, words: ['Drained and proven', 'Wrong or late', 'In the tray'], bad: r => r.late + r.lost,
    title: 'How much through', job: 'Let as much water through as the pipes can take', need: [1, .95, .95], sizes: ['8 cellars, 6 landings', '30 cellars, 14 landings', '48 cellars, 26 landings, wide pipes'], par: 243320,
    brief: ['The stair is wet from here on. Each letter is one flooded cellar with old pipes. letter.pipes is a list of (from, to, width). Water stands on landing 0 and must come out on landing letter.sea. On all other landings, as much must leave as comes in.', 'push(letter, way, amount) lets water through along one way, from 0 to letter.sea. Every pipe on it needs room for the whole amount. A step may also go against a pipe that carries water. Nothing runs uphill there: that much of its water turns off before the pipe and takes the rest of your way, and your new water takes its old place.', 'When nothing more fits, prove it. Call prove(letter, above) with a group of landings that contains 0 but not the sea. The pipes that lead out of the group are the narrowest place. The proof holds if exactly as much water runs as these pipes could take.', 'Some letters are not about water. letter.about is then "keepers": 0 leads to keepers, keepers lead to doors they have a key for, and doors lead to the sea. All widths are 1, so that each keeper watches one door, and each door has one keeper.'],
    calls: [...W, ['push(letter, way, amount)', '10 ticks', 'Let this much more through along a list of landings from 0 to letter.sea'], ['prove(letter, above)', '10 ticks', 'Finish the letter. above is a list, set or dict of the landings on the upper side of the narrowest place']],
    start: `# Finds a way with room in every pipe, lets as much through as fits, and looks again.
from collections import deque

def find_way(below, room, sea):
    came_from = {0: None}
    line = deque([0])
    while line and sea not in came_from:
        here = line.popleft()
        for there in below[here]:
            if there not in came_from and room[here, there] > 0:
                came_from[there] = here
                line.append(there)
    return came_from

while is_open():
    wait()
    letter = take()
    sea = letter.sea
    below = {place: [] for place in range(sea + 1)}
    room = {}
    for a, b, width in letter.pipes:
        below[a].append(b)
        room[a, b] = width
    while True:
        came_from = find_way(below, room, sea)
        if sea not in came_from:
            break
        way = [sea]
        while way[-1] != 0:
            way.append(came_from[way[-1]])
        way.reverse()
        amount = min(room[a, b] for a, b in zip(way, way[1:]))
        push(letter, way, amount)
        for a, b in zip(way, way[1:]):
            room[a, b] -= amount
    prove(letter, came_from)
`,
    setup(r, w) {
      const n = [8, 30, 48][w], g = [2500, 14000, 25000][w]; let t = 0; r.world = { net: new Map(), gap: g, from: 0, live: null, sad: null, said: [] as string[], red: [] as number[] };
      const kinds = shuffle(Array.from({ length: n }, (_, i) => i % 4 === 3), r.rnd);
      for (let i = 0; i < n; i++) { const x = net(r, w, kinds[i]), l = r.letter(t, t + g * 6, pick(r, 0, 39), { about: x.people ? 'keepers' : 'water', sea: x.n - 1, pipes: rows(x.pipes) }); r.world.net.set(l, x); t += 1 + gap(r, g) } r.dawn = t + g * 10;
    },
    api: r => ({
      push: (_v, [h, p, x]) => {
        const l = r.held(h, 'push'), g: Net = r.world.net.get(l), way = wholes(p, 'the way', g.n - 1), much = int(x, 'the amount', 1); if (way[0] !== 0 || way[way.length - 1] !== g.n - 1) raise('ValueError', `a way must go from 0 to the sea, here ${g.n - 1}, not from ${way[0] ?? 'nowhere'} to ${way[way.length - 1] ?? 'nowhere'}`); if (new Set(way).size < way.length) raise('ValueError', 'this way comes to the same landing twice');
        way.slice(1).forEach((b, i) => { const a = way[i]; if (!g.width.has(a * 100 + b) && !g.width.has(b * 100 + a)) raise('ValueError', `there is no pipe between ${a} and ${b}`); const k = room(g, a, b); if (k < much) raise('ValueError', g.width.has(a * 100 + b) ? `the pipe from ${a} to ${b} has room for only ${k} more, not ${much}` : `only ${k} runs from ${b} to ${a}, so ${much} cannot be taken back there`) });
        r.spend(10); shift(g, way, much); g.through += much; g.last = way; r.world.live = { g, id: l.h.at.id, end: null }; r.emit('link', { road: l.road, n: (l.road + 7) % 40 }); return null;
      },
      prove: (_v, [h, s]) => {
        const l = r.held(h, 'prove'), g: Net = r.world.net.get(l), side = new Set(wholes(s, 'the group', g.n - 1)), w = r.world; if (!side.has(0)) raise('ValueError', 'the group must contain landing 0, where the water stands'); r.spend(10);
        const cut = side.has(g.n - 1) ? -1 : wall(g, side).reduce((t, p) => t + p[2], 0), left = open(g.n, g.pipes, g, true).way; keep(w.said, `${g.through}/${g.most}`, 16); w.red = w.red.map((i: number) => i - (w.said.length === 16 && w.seen >= 16 ? 1 : 0)).filter((i: number) => i >= 0); w.seen = (w.seen ?? 0) + 1;
        const live = { g, id: l.h.at.id, end: { side, cut, left } }; w.live = live;
        if (cut === g.through) { r.deliver(l, l.road); if (r.vm.now > l.due) w.red.push(w.said.length - 1) }
        else { l.state = 'gone'; r.lost++; w.red.push(w.said.length - 1); w.sad = live; r.emit('flood', { road: l.road }); r.emit('lost', { road: l.road }); r.blame(cut < 0 ? `cellar ${l.h.at.id}: the sea is in your group, so nothing leads out of it` : `cellar ${l.h.at.id}: ${g.people ? `${g.through} doors are watched` : `${g.through} runs`}, but the pipes out of your group could take ${cut}${left ? '. More would fit' : '. No more fits, but you named the wrong place'}`) } return null;
      },
    }),
    view: r => {
      const w = r.world, x = w.live; if (!x) return [{ kind: 'cells', label: 'No water runs yet', v: [] }];
      const live: Net = x.g, hot = steps(live.last), done = x.end && !(x.end.cut !== live.through) ? new Set(wall(live, x.end.side).map(p => p[0] * 100 + p[1])) : null, f = (a: number, b: number) => live.run.get(a * 100 + b)!, s = w.sad, out: Panel[] = [];
      out.push(drawNet(live, `Cellar ${x.id}: ${live.through} ${live.people ? 'doors watched' : 'runs'}. ${done ? 'Blue: the narrowest place' : 'Grey: water. Blue: full. Yellow: your last way'}`, (a, b) => done ? done.has(a * 100 + b) ? 4 : f(a, b) ? 1 : 0 : hot.has(a * 100 + b) ? 2 : f(a, b) === live.width.get(a * 100 + b) ? 4 : f(a, b) ? 1 : 0));
      if (s) { const g: Net = s.g, way: number[] = s.end.left ?? [], red = way.length ? steps(way) : new Set(wall(g, s.end.side).map(p => p[0] * 100 + p[1])), against = new Set(way.slice(1).map((b, i) => b * 100 + way[i]).filter(k => g.width.has(k))), turns = against.size;
        out.push(drawNet(g, `Cellar ${s.id} was wrong. ${way.length ? `Red: a way that was still open${turns ? '. Yellow: there it goes against the water' : ''}` : 'Red: the place you named. It is not the narrowest'}`, (a, b) => red.has(a * 100 + b) ? against.has(a * 100 + b) ? 2 : 3 : g.run.get(a * 100 + b) ? 1 : 0, v => way.includes(v) && v && v < g.n - 1 ? 3 : 0)) }
      out.push({ kind: 'cells', label: 'Your last cellars: what went through, of what could', v: w.said.slice(), bad: w.red.slice() }); return out;
    },
    hints: ['Look at the red way on the board. It was still open when your program gave up. One of its steps goes against a pipe that already carries water.', 'Your first ways were not wrong, but some of that water stood in the way of better ways. Do you have to know that before? Or can you change your mind later?', 'When 5 go from a to b, you gain something: from now on, 5 can be taken back there. Write that down as room in the other direction, and let your search use it like any other pipe. And at the end, the landings that the last search could still reach are the group for prove().', 'for a, b, width in letter.pipes:\n    room[a, b] = width\n    room[b, a] = ...        # nothing to take back yet\n    below[a].append(b)\n    below[b].append(...)\n\n# and after each push\nfor a, b in zip(way, way[1:]):\n    room[a, b] -= amount\n    room[b, a] += ...'],
    card: { name: 'Maximum flow, minimum cut and matching', plain: 'Push along any way with room, and remember that every push can be taken back. When no way is left, the landings you still reach show the narrowest place, and its width is exactly the flow. The two numbers prove each other.', work: 'Finding the bottleneck in a network, planning which worker does which job, dividing teams, cutting a picture into front and back. Keepers and doors are a matching: a flow where every width is 1. If you always take the way with the fewest steps, the number of pushes stays small however wide the pipes are (Edmonds-Karp). Dinic is the faster version most people use.', practise: 'CSES problem set: Download Speed (flow), Police Chase (cut), School Dance (matching). LeetCode 1349 Maximum Students Taking Exam can be solved as a matching', say: 'You found a flow of 18. How do you convince somebody, without showing your program, that 19 is impossible?', twist: 'Some landings can only take 10 through themselves, however wide the pipes are. How do you draw such a landing, so that your program works without a change?' },
    found: ['The cellars are dry. On the wall of the last one there is a line for the height of the water, year after year, always a little higher. Under today you draw the line on the ground.', 'In the third cellar stood a table, laid for eleven. The plates had floated up and settled again in the right places.'],
  },
  {
    id: 'meet-above', place: 'ridge', storm: .4, words: ['Told right', 'Wrong or late', 'In the tray'], bad: r => r.late + r.lost,
    title: 'Three for supper', job: 'Find the landing where three friends should eat', need: [1, .97, .97], sizes: ['16 letters, 20 landings', '200 letters, 600 landings', '1,200 letters, 4,000 landings'], par: 298195,
    brief: ['Here the stair branches, and the branches branch again. Landings are numbered in the order they were dug, and each was dug from an older one. ABOVE is a list: ABOVE[7] is the landing just above landing 7. Landing 0 is the top, and ABOVE[0] is 0. On this part of the stair, one person lives on each landing. The stair never changes tonight.', 'Most letters come from three friends who want to eat together. letter.ask is then "three", and letter.friends has the three landings where they live. Answer with the landing where the table should stand, so that the three walk as few steps as possible in all, up or down. There is always exactly one such landing.', 'Now and then there is a feast. letter.ask is then "all", and everybody on the stair walks to landing letter.at. Answer how many steps that makes, for all of them together. Every letter has a lot of time tonight, so nobody minds if you prepare something before the first answer.'],
    calls: [...W, ['ABOVE', 'free', 'A list of all landings: ABOVE[x] is the landing just above x, and always a smaller number. Reading one costs 1 tick, as in every list'], ['answer(letter, number)', '10 ticks', 'For "three" the number of a landing, for "all" the number of steps']],
    start: `# Tries every landing as the place for the table, and walks there from each friend.
depth = [0]
for place in range(1, len(ABOVE)):
    depth.append(depth[ABOVE[place]] + 1)

def steps(a, b):
    count = 0
    while a != b:
        if depth[a] >= depth[b]:
            a = ABOVE[a]
        else:
            b = ABOVE[b]
        count += 1
    return count

def table(friends):
    return min(range(len(ABOVE)), key=lambda place: sum(steps(friend, place) for friend in friends))

def feast(at):
    return sum(steps(person, at) for person in range(len(ABOVE)))

while is_open():
    wait()
    letter = take()
    if letter.ask == 'three':
        answer(letter, table(letter.friends))
    else:
        answer(letter, feast(letter.at))
`,
    setup(r, w) {
      const N = [20, 600, 4000][w], n = [16, 200, 1200][w], g = [1500, 700, 700][w], up = tree(r, N, [4, 6, 8][w]), d = deep(up), all = allSteps(up, d); let t = 0; r.world = { up, d, gap: g, from: 0, cost: [0, 0], bad: new Set<number>(), back: [] as number[], pic: null, sad: false, asked: new Map() };
      const kinds = shuffle(Array.from({ length: n }, (_, i) => i % 4 < 3), r.rnd);
      for (const three of kinds) {
        const at = pick(r, 0, N - 1), who = new Set([at]); if (r.rnd() < .1) { let x = at; for (let k = pick(r, 1, 40); k; k--) x = up[x]; who.add(x) } while (who.size < 3) who.add(pick(r, 0, N - 1)); // Now and then one friend lives above another.
        const f = shuffle([...who], r.rnd), l = question(r, t, t + [30, 600, 900][w] * g, pick(r, 0, 39), three ? { ask: 'three', friends: f } : { ask: 'all', at }, three ? knot(up, d, f) : all[at]); r.world.asked.set(l, f); t += 1 + gap(r, g);
      } r.dawn = t + [40, 700, 1100][w] * g;
    },
    consts: r => ({ ABOVE: new List(r.world.up.slice()) }),
    api: r => {
      const done = answer(r); return {
        answer: (vm, [h, x]) => {
          const l = r.held(h, 'answer'), w = r.world, three = l.h.at.ask === 'three', k = three ? 0 : 1, good = r.good, want = w.want.get(l); if (x === null || x === undefined) raise('TypeError', 'the answer is None. Does your function return its result?'); done(vm, [h, x]);
          const now = r.vm.now - r.waited; w.cost[k] = now - w.from; w.from = now; const ok = r.good > good, late = !ok && vm.eq(x, want); if (ok) w.bad.delete(k); else w.bad.add(k); keep(w.back, r.nextL - r.good - r.late - r.lost, 60);
          if ((ok || late) && w.sad) return null; const y = vm.repr(x).slice(0, 12), id = l.h.at.id; w.sad = !ok && !late;
          if (!three) { w.pic = { bars: [typeof x === 'number' ? Math.min(1e9, Math.max(0, x)) : 0, want], label: `Letter ${id}: the steps of everybody to landing ${l.h.at.at}, you and the truth${late ? '. Right, but late' : ''}`, sad: w.sad }; return null }
          const f: number[] = js(w.asked.get(l)), all = (v: number) => f.reduce((s, q) => s + w.d[q] + w.d[v] - 2 * w.d[meet(w.up, w.d, q, v)], 0), said = w.sad && typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < w.up.length ? x : null;
          w.pic = supper(w.up, w.d, f, said, `Letter ${id}: ${ok ? `right, blue ${want}` : late ? 'right, but late' : said === null ? `there is no landing ${y}. Right was ${want}` : `red ${said} makes ${all(said)} steps, blue ${want} only ${all(want)}`}. Yellow: the ways of the friends`); return null;
        },
      };
    },
    view: r => {
      const w = r.world, o = w.pic, wait = r.nextL - r.good - r.late - r.lost, out: Panel[] = [];
      out.push(!o ? { kind: 'cells', label: `Nothing is answered yet, and ${wait} letter${wait === 1 ? ' is' : 's are'} waiting. The stair has ${w.up.length} landings`, v: [] } : o.kind ? o : { kind: 'bars', label: o.label, names: ['you', 'truth'], v: o.bars, bad: o.sad ? [0] : [] });
      out.push({ kind: 'bars', label: 'Ticks for the last letter of each kind. Red: wrong or late. The line: usual time to the next', names: ['three', 'all'], v: w.cost.map((x: number) => Math.min(x, w.gap * 20)), limit: w.gap, bad: [...w.bad] }, { kind: 'line', label: 'Letters waiting', v: [...w.back, wait] }); return out;
    },
    hints: ['Look at the bars. To try every landing as the table means thousands of walks for one letter, and letters come much faster than that. Then look at the picture of a finished letter. What is special about the landing in the middle?', 'Pull three strings tight on a stair without circles. They cross in one knot, and nowhere else is better. To find it, let two friends walk up until they meet, and do that for each pair. You get three landings, and at least two of them are the same. Which one is the knot? And for "all": if the feast moves from a landing to one just below it, who has one step less, and who has one step more?', 'Now each letter needs only a few climbs, but one climb is still hundreds of landings long. The stair never changes, so hang ropes before the first letter. From each landing, one rope goes 1 up, one goes 2 up, one 4, one 8. The rope of 8 is just the rope of 4, twice. First bring the lower person level with the other. Then try the longest rope first, and take it only if the two would still stand on different landings. A rope that brings them together may already be too long.', 'jump = [ABOVE]\nfor k in range(1, 12):\n    last = jump[-1]\n    jump.append([last[last[x]] for x in range(len(ABOVE))])\n\ndef meet(a, b):\n    # 1. bring the deeper one up, by the difference in depth\n    ...\n    # 2. go up together, but stay apart\n    if a == b:\n        return a\n    for rope in reversed(jump):\n        if ...:\n            a, b = rope[a], rope[b]\n    return ABOVE[a]\n\ndef table(a, b, c):\n    three = [meet(a, b), meet(b, c), meet(a, c)]\n    return ...              # which of them?\n\n# below[x]: people on x and under it. Count from the last landing to the first.\n# total[x] = total[ABOVE[x]] - below[x] + (n - below[x])'],
    card: { name: 'Lowest common ancestor (binary lifting) and rerooting', plain: 'Three ways in a tree cross in one point: the deepest of the three places where two of them meet. To find a meeting fast, keep for every node its ancestor 1, 2, 4, 8 up. Any height is a sum of such jumps, so a climb of a thousand takes about ten. Rerooting moves the answer for one root to its child in one small sum, so two walks give the answer for all.', work: 'Before a merge, Git looks for the newest commit that two branches share, with other means, because its history is not a tree. The same question comes up in family trees, folder trees and class hierarchies. The table costs n times log n once, and it pays only if there are many questions about a tree that stays the same.', practise: 'LeetCode 1483 Kth Ancestor of a Tree Node, 236 Lowest Common Ancestor of a Binary Tree, 834 Sum of Distances in Tree. CSES: Company Queries II, Distance Queries', say: 'You let the friends meet in pairs and get three landings. Why are at least two of them always the same, and why is the table never better anywhere else than at the deepest one?', twist: 'Somebody digs a new landing at the end of a branch while you work. Which of your tables can grow by one row, and which one is wrong everywhere?' },
    found: ['The feast is on landing 0 in the end, because nobody could agree. Everybody complains about the climb and nobody leaves before two.', 'Beside each landing there is a small hook in the rock, at the height of a hand. Some still have a bit of rope on them. The first is one landing up, the next two, the next four.'],
  },
  {
    id: 'the-deep-stair', place: 'yard', storm: .8, boss: true, words: ['Doors opened', 'Wrong or late', 'In the tray'], bad: r => r.late + r.lost,
    title: 'The deep stair', job: 'Open the doors, whatever they ask', need: [1, .97, .97], sizes: ['14 letters, tiny questions', '42 letters, middle questions', '49 letters, large questions'], par: 578505,
    brief: ['The last part of the stair has seven doors, one below the other, and they are asked for all night. letter.door is a number from 1 to 7. Behind each number there is always the same kind of question, but no door tells you its kind.', 'letter.says is the question in plain words. Print it once for each door and read it well. letter.n and letter.data belong to it, and door 4 also has letter.pairs. Use answer(letter, value) before letter.due.', 'Two doors can ask the same thing in different clothes. And some of your old programs may fit, if you first draw the question again: with other landings, or with one landing more.'],
    calls: [...W, ['answer(letter, value)', '10 ticks', 'Give the door a whole number, or True or False']],
    start: `# A first idea for three of the doors.
def keepers(letter):
    taken = set()
    for k in range(letter.n):
        for keeper, door in letter.data:
            if keeper == k and door not in taken:
                taken.add(door)
                break
    return len(taken)

def secret(letter):
    told = {b for a, b in letter.data}
    return letter.n - len(told)

def coal(letter):
    heaps = list(letter.data)
    shovels = 0
    while len(heaps) > 1:
        i = min(range(len(heaps) - 1), key=lambda i: heaps[i] + heaps[i + 1])
        heaps[i:i + 2] = [heaps[i] + heaps[i + 1]]
        shovels += heaps[i]
    return shovels

DOORS = {2: keepers, 5: secret, 7: coal}
seen = set()

while is_open():
    wait()
    letter = take()
    if letter.door not in seen:
        seen.add(letter.door)
        print(letter.door, letter.says)
        print(letter.n, letter.data)
    if letter.door in DOORS:
        answer(letter, DOORS[letter.door](letter))
    else:
        answer(letter, 0)
`,
    setup(r, w) {
      const n = [14, 42, 49][w], g = [2500, 9000, 42000][w], kinds: number[] = []; let t = 0; while (kinds.length < n) kinds.push(...shuffle([0, 1, 2, 3, 4, 5, 6], r.rnd)); r.world = { quest: new Map(), gap: g, from: 0, cost: Array(7).fill(0), bad: new Set<number>(), back: [] as number[], pic: null, sad: false };
      for (const k of kinds) { const q = DOORS[k](r, w), l = question(r, t, t + g * 10, pick(r, 0, 39), { door: k + 1, says: SAYS[k](q.n), n: q.n }, q.want); l.h.at.data = q.data; if (q.pairs) l.h.at.pairs = q.pairs; r.world.quest.set(l, q); t += 1 + gap(r, g) } r.dawn = t + g * 14;
    },
    api: r => {
      const done = answer(r); return {
        answer: (vm, [h, x]) => {
          const l = r.held(h, 'answer'), w = r.world, k = l.h.at.door - 1, q: Quest = w.quest.get(l), good = r.good; if (x === null || x === undefined) raise('TypeError', 'the answer is None. Does your function return its result?'); done(vm, [h, x]);
          const now = r.vm.now - r.waited, ok = r.good > good, late = !ok && vm.eq(x, py(q.want)), said = vm.repr(x).slice(0, 12); w.cost[k] = now - w.from; w.from = now; if (ok) w.bad.delete(k); else w.bad.add(k); keep(w.back, r.nextL - r.good - r.late - r.lost, 60);
          if (!ok && !late || !w.sad) w.pic = q.draw(`Door ${k + 1}: ${ok ? `right, ${vm.repr(py(q.want))}` : late ? 'right, but late' : `you said ${said}, right was ${vm.repr(py(q.want))}`}`); w.sad ||= !ok && !late; return null;
        },
      };
    },
    view: r => { const w = r.world; return [w.pic ?? { kind: 'cells', label: 'No door has been answered yet', v: [] }, { kind: 'bars', label: 'Ticks for the last letter of each door. Red: wrong or late. The line: usual time to the next', names: [1, 2, 3, 4, 5, 6, 7].map(i => 'door ' + i), v: w.cost.map((x: number) => Math.min(x, w.gap * 8)), limit: w.gap, bad: [...w.bad] }, { kind: 'line', label: 'Letters waiting', v: [...w.back, r.nextL - r.good - r.late - r.lost] }] },
    hints: ['Print letter.says and the small data of all seven doors, and solve each once with a pencil. The board keeps the last wrong door and shows a right answer to it.', 'For each door, ask three things. What are the landings, and what are the roads? What is a step worth? And which work would a simple program do again and again?', 'Doors 2 and 3 are one question about water: give every keeper and every passage a width of 1. Door 4 is made of climbs, and you have ropes. For door 1, swapping multiplies. A loop that makes you richer is a loop where the product is above 1. In door 5, people who all tell each other are like one person. Door 6 must remember which colours are used and which came last. For door 7, think of the last two heaps, not of the first two.', 'def keepers(letter):\n    # 0 is the top, then the keepers, then the doors, then the sea\n    n = letter.n\n    pipes = [(0, 1 + k) for k in range(n)]\n    pipes += [(1 + k, 1 + n + d) for k, d in letter.data]\n    pipes += ...\n    return most_through(pipes, 2 * n + 1)\n\ndef richer(letter):\n    best = [1.0] * letter.n      # start with one piece of everything\n    for round in range(letter.n):\n        ...                      # does any swap still give more?\n\nDOORS = {1: richer, 2: keepers, ...}'],
    card: { name: 'Reductions: an old problem in new clothes', plain: 'Most hard questions are not new. Say what the points are, what the links are and what a link is worth. Then look which program you already have fits that picture.', work: 'Seven doors, five ideas: Bellman-Ford, maximum flow (twice: a matching and a cut), lowest common ancestor, strongly connected components, and dynamic programming over sets and over intervals. A good engineer turns a new problem into a known one, and then uses a tested library. Door 1 leaves out fees and time: in a real market the prices change while you walk round the circle.', practise: 'LeetCode 1000 Minimum Cost to Merge Stones, 312 Burst Balloons, 847 Shortest Path Visiting All Nodes, 399 Evaluate Division. CSES: School Dance, Police Chase, Planets and Kingdoms', say: 'Take door 5. Explain in one minute why it is not enough to count the people nobody tells.', twist: 'A new door: bell b must ring at most 5 minutes after bell a, bell a at least 2 minutes before bell c, and so on, a hundred such rules. Can all of them be kept? One of your seven programs already knows.' },
    found: ['The seventh door has no lock at all. Somebody had only leaned a broom against it from the other side.', 'Behind it the stair ends on a small ledge, just above the sea. You went down all night, and now the whole sky is there. On the ledge lie seven stones in a row, for people who like to count.', 'Out on the water the Far Light blinks, so near that it throws your shadow on the last step. The ninth word is COME.'],
  },
];
