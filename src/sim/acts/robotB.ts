import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { Flt, Host, int, method, num, shuffle } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
/** A random number with the shape of a bell: middle 0, spread 1. */
const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

// ---- follow-the-line: a cart, a painted line, and posts on both sides of it ----
const TICK = .00005, DT = .01, TURN = 1000, LAG = .14, WIDE = .32, STEP = .05, SPEEDUP = 5, BRAKE = 4, SHARP = 2.5;
type Spot = { x: number; y: number; h: number; k: number };
type Trip = { line: Spot[]; grip: number; top: number; gates: number[]; due: number[]; ideal: number };
/** The line of one trip: rows across the yard, joined by two tight corners, with a swerve in some rows. */
const paint = (r: Run, w: number): Spot[] => {
  const out: Spot[] = []; let x = 4, y = 1.5, h = 0, dir = 1; const rows = w ? 4 : 3, apart = 16.5 / (rows - 1), wave = shuffle([1, 1, 0, 0, 1], r.rnd);
  const go = (len: number, k: number) => { for (let n = Math.round(len / STEP); n > 0; n--) { out.push({ x, y, h, k }); h += k * STEP; x += Math.cos(h) * STEP; y += Math.sin(h) * STEP } };
  for (let i = 0; i < rows; i++) {
    const R = w ? between(r, .6, .85) : 2, end = dir > 0 ? 44 - 1.5 - R - r.rnd() * 5 : 1.5 + R + r.rnd() * 5, room = Math.abs(end - x);
    if (w && wave[i]) { const a = between(r, .5, .8), q = between(r, 1, 1.6), s = r.rnd() < .5 && i ? 1 : -1, long = 4 * q * Math.sin(a), first = between(r, room * .3, room * .7 - long); go(first, 0); go(q * a, s * dir / q); go(2 * q * a, -s * dir / q); go(q * a, s * dir / q) }
    go(Math.max(.5, Math.abs(end - x)), 0); h = Math.round(h / Math.PI) * Math.PI; if (i < rows - 1) { go(Math.PI / 2 * R, dir / R); go(apart - 2 * R, 0); go(Math.PI / 2 * R, dir / R) } dir = -dir;
  }
  return out;
};
/** Seconds needed to reach each spot of a line by a careful driver. */
const pace = (line: Spot[], grip: number, top: number) => { const v = line.map(p => Math.min(top, Math.sqrt(grip * .7 / Math.max(.01, Math.abs(p.k))))); for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * .8 * STEP)); v[0] = .3; for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * SPEEDUP * STEP)); let t = 0; return v.map(x => t += STEP / x) };
/** Moves the cart up to the present. */
const roll = (r: Run) => {
  const w = r.world, c = w.cart;
  while (w.t + DT <= r.vm.now * TICK && r.left > 0) {
    w.t += DT; const trip: Trip = w.trips[w.trip], line = trip.line; if (w.t < w.begin) continue;
    if (w.hold > 0) { w.hold -= DT; c.v = 0; continue }
    c.v += clip(c.askV - c.v, -BRAKE * DT, SPEEDUP * DT); w.push += (-w.push * .5 + bell(r) * 1.1) * DT; c.k += (c.askK - c.k) * DT / LAG; c.h += c.v * (c.k + w.push * .03) * DT; c.x += Math.cos(c.h) * c.v * DT; c.y += Math.sin(c.h) * c.v * DT; w.far += c.v * DT;
    let i = w.i; const d2 = (j: number) => (line[j].x - c.x) ** 2 + (line[j].y - c.y) ** 2; while (i < line.length - 1 && d2(i + 1) <= d2(i)) i++; w.i = i;
    const p = line[i], off = Math.hypot(p.x - c.x, p.y - c.y); w.off = off; w.worst = Math.max(w.worst, off); const pull = c.v * c.v * Math.abs(c.k); w.slip = Math.max(0, w.slip + (pull - trip.grip) * DT); w.slipped = w.slip ? w.slipped + w.slip * DT : 0; if (w.slipped > .03) { if (!w.slid) w.slides++; w.slid = true; w.slip = w.slipped = 0 }
    if (w.t >= w.snap) { w.snap += .1; keep(w.trail, { x: c.x, y: c.y, bad: off > WIDE || w.slid }, 70); keep(w.offs, Math.round(off * 100) * Math.sign(-(c.x - p.x) * Math.sin(p.h) + (c.y - p.y) * Math.cos(p.h)), 80); keep(w.speeds, Math.round(c.v * 10) / 10, 80); keep(w.mays, Math.min(trip.top, Math.round(Math.sqrt(trip.grip / Math.max(.001, Math.abs(p.k))) * 10) / 10), 80) }
    while (w.gate < trip.gates.length && i >= trip.gates[w.gate]) pass(r);
    const late = w.t - w.begin > trip.due[trip.due.length - 1] + 5;
    if (off > 1.6 && w.gate < trip.gates.length && !late) { w.lifted++; Object.assign(c, { x: p.x, y: p.y, h: p.h, k: p.k, v: 0 }); w.hold = 2; r.blame(`the cart left the line on trip ${w.trip + 1} and had to be carried back`); r.emit('knock', { road: w.trip }) }
    if (late) while (w.gate < trip.gates.length) { w.gate++; r.late++; r.blame(`trip ${w.trip + 1} was so slow that Tobias stopped it`) }
    if (w.gate >= trip.gates.length && w.trip < w.trips.length - 1) load(r, w.trip + 1);
  }
};
const pass = (r: Run) => {
  const w = r.world, trip: Trip = w.trips[w.trip], t = w.t - w.begin, g = w.gate++, name = `trip ${w.trip + 1}, post ${g + 1}`;
  if (w.worst > WIDE) { r.lost++; w.hits++; r.blame(`${name}: the cart was ${Math.round(w.worst * 100)} cm from the line and hit the post`); r.emit('lost', { road: g }) }
  else if (w.slid) { r.lost++; r.blame(`${name}: at ${w.cart.v.toFixed(1)} m/s ${Math.abs(trip.line[w.i].k) < .1 ? 'the line is straight here, but the cart swung so hard that the load slid off' : 'the bend was too sharp, and the load slid off'}`); r.emit('lost', { road: g }) }
  else if (t > trip.due[g]) { r.late++; r.blame(`${name}: ${(t - trip.due[g]).toFixed(1)} seconds late`); r.emit('send', { road: g, late: true }) }
  else { r.good++; r.emit('send', { road: g, late: false }) }
  w.slid = false; w.worst = 0;
};
const load = (r: Run, n: number) => { const w = r.world, t: Trip = w.trips[n], p = t.line[0]; w.trip = n; w.i = 0; w.gate = 0; w.begin = w.t + (n ? .5 : .1); w.slid = false; w.slip = w.slipped = 0; w.worst = 0; w.trail = []; w.hold = 0; w.push = 0; Object.assign(w.cart, { x: p.x, y: p.y, h: p.h, v: 0, k: 0, askV: 0, askK: 0 }); w.h.at.trip = n; w.h.at.grip = new Flt(t.grip); w.h.at.top = new Flt(t.top) };

// ---- through-the-yard: one wide machine, a yard with walls and doors, and crates that other people move ----
const YW = 48, YH = 25, PACE = 800, SEES = 7, BUMP = 45000, SIDES = [1, YW, -1, -YW];
type Job = { from: number; to: number; due: number; shut: number[]; best: number };
const open = (g: string[], c: number) => g[c] === '.' || g[c] === '~';
const tight = (g: string[], c: number) => { for (const d of [-YW - 1, -YW, -YW + 1, -1, 1, YW - 1, YW, YW + 1]) if (!open(g, c + d)) return true; return false };
const price = (g: string[], c: number) => PACE * (g[c] === '~' ? 3 : 1) + (tight(g, c) ? PACE * 3 : 0);
const apart = (a: number, b: number) => Math.max(Math.abs(a % YW - b % YW), Math.abs(Math.floor(a / YW) - Math.floor(b / YW)));
let opened = 0; // how many squares the last search had to open
/** The cheapest way over open squares, without the first one, or null. */
const cheapest = (g: string[], from: number, to: number): number[] | null => {
  const cost = new Map([[from, 0]]), prev = new Map<number, number>(), rows: [number, number][][] = [[[from, 0]]], left = (c: number) => Math.abs(c % YW - to % YW) + Math.abs(Math.floor(c / YW) - Math.floor(to / YW)); opened = 0;
  for (let k = 0; k < rows.length; k++) for (const [c, paid] of rows[k] ?? []) { if (cost.get(c) !== paid) continue; opened++; if (c === to) { const out: number[] = []; for (let x = to; x !== from; x = prev.get(x)!) out.push(x); return out.reverse() } for (const d of SIDES) { const n = c + d; if (!open(g, n)) continue; const v = paid + price(g, n) / PACE; if (v < (cost.get(n) ?? Infinity)) { cost.set(n, v); prev.set(n, c); (rows[Math.max(k, v + left(n))] ??= []).push([n, v]) } } }
  return null;
};
// ---- a-thousand-guesses: a machine in a house where one half was built twice ----
const HALF = ['###########', '#...#......', '#...#......', '#...#......', '##.####.###', '...........', '...........', '###.####.##', '#.....#....', '#.....#....', '#.....#....', '###########'];
const HH = HALF.length, REACH = 5, NEARBY = 1.2, ASK = 30000;
type Turn = { x: number; y: number; dx: number; dy: number; seen: number[]; moved: boolean };
const house = (w: number) => HALF.map((row, y) => { const hall = y === 5 || y === 6, a = (hall ? '#' : '') + row.slice(hall ? 1 : 0); return w ? a + row + '#' : a + '#' });
/** How far it is to the next wall: east, south, west, north. Null inside a wall. */
const look = (h: string[], x: number, y: number): number[] | null => {
  const a = Math.floor(x), b = Math.floor(y); if (!(x >= 0 && y >= 0) || h[b]?.[a] !== '.') return null; let e = a, s = b, w = a, n = b;
  while (h[b][e] === '.' && e - x < REACH) e++; while (h[s][a] === '.' && s - y < REACH) s++; while (h[b][w] === '.' && x - w < REACH + 1) w--; while (h[n][a] === '.' && y - n < REACH + 1) n--;
  return [Math.min(REACH, e - x), Math.min(REACH, s - y), Math.min(REACH, x - w - 1), Math.min(REACH, y - n - 1)];
};

// ---- the-night-shift: many machines in lanes that are one square wide ----
const LW = 39, LH = 14, BEAT = 20000, FULL = 240, FILL = 10, OUCH = 6, ACROSS = [1, 13, 25, 37], DOWN = [1, 5, 9, 13];
type Task = { h: Host; id: number; from: number; to: number; at: number; due: number; s: 0 | 1 | 2 | 3 | 4 }; // 0 not here yet, 1 waiting, 2 carried, 3 delivered, 4 late or broken
type Mover = { h: Host; n: number; name: string; at: number; ask: number; home: number; power: number; job: Task | null; hurt: number; still: number; dead: boolean; note: string };
const lanes = () => { const g: string[] = Array.from({ length: LW * (LH + 1) }, (_, i) => ACROSS.includes(i % LW) && i >= LW && i < LW * LH || DOWN.includes(Math.floor(i / LW)) && i % LW && i % LW < LW - 1 ? '.' : '#'), bays: number[] = []; for (const y of [2, 4, 6, 8, 10, 12]) for (const a of [1, 13, 25]) for (const d of [3, 6, 9]) { const c = y * LW + a + d; g[c] = 'o'; bays.push(c) } return { g, bays } };
/** Steps from every square to one goal, as if the yard was empty. */
const spread = (g: string[], to: number) => { const d = new Int16Array(g.length).fill(-1), q = [to]; d[to] = 0; for (const c of q) for (const k of [1, LW, -1, -LW]) if (g[c + k] && g[c + k] !== '#' && d[c + k] < 0) { d[c + k] = d[c] + 1; q.push(c + k) } return d };
const pair = (c: number) => new Tuple([c % LW, Math.floor(c / LW)]);

/** Somebody puts crates into the next door on the best way, out of sight. Not if that would close the last way. */
const shutDoor = (g: string[], doors: number[][], at: number, to: number): number[] | null => { const way = cheapest(g, at, to) ?? [], c = way.find((c, i) => i < way.length - 1 && apart(at, c) > SEES && doors.some(d => d.includes(c))); if (c === undefined) return null; const door = doors.find(d => d.includes(c))!, next = g.slice(); for (const q of door) next[q] = 'o'; return cheapest(next, at, to) ? door : null };
/** Reads a square such as (3, 4). Outside the yard gives -1. */
const square = (x: Val, f: string): number => { if (!(x instanceof Tuple || x instanceof List) || x.a.length !== 2) raise('TypeError', `${f}() needs a square such as (3, 4), not ${typeName(x ?? null)}`); const a = int(x.a[0], 'x'), b = int(x.a[1], 'y'); return a < 0 || b < 0 || a >= YW || b >= YH ? -1 : b * YW + a };
const see = (r: Run, c: number) => { const w = r.world; if (w.know[c] === w.g[c]) return; const pile = w.piles.find((p: number[]) => p.includes(c)); for (const q of pile ?? [c]) if (w.know[q] !== w.g[q]) { w.know[q] = w.g[q]; w.fresh.push(q) } };
/** Pip sees every square near it. */
const sight = (r: Run) => { const w = r.world; for (let y = -SEES; y <= SEES; y++) for (let x = -SEES; x <= SEES; x++) { const a = w.at % YW + x, b = Math.floor(w.at / YW) + y; if (a >= 0 && b >= 0 && a < YW && b < YH) see(r, b * YW + a) } };
/** The next crate. The things that were in the way are carried off, and Pip knows it. */
const aim = (r: Run) => { const w = r.world, j: Job = w.jobs[w.i], sq = (c: number) => new Tuple([c % YW, Math.floor(c / YW)]); for (const p of w.piles) for (const c of p) w.g[c] = '.'; for (const p of w.piles) see(r, p[0]); w.piles = []; w.at = j.from; w.steps = 0; w.lookedOld = -1; w.began = r.vm?.now ?? 0; w.red = new Set(); w.use = [0, 0, 0, 0]; w.h.at.at = sq(j.from); w.h.at.goal = sq(j.to); w.h.at.due = j.due };
/** Counts the place that was said in this turn. */
const judgeTurn = (r: Run) => {
  const w = r.world; if (w.i < 0 || w.counted === w.i) return; w.counted = w.i; const t: Turn = w.turns[w.i], s = w.said, d = s ? Math.hypot(s[0] - t.x, s[1] - t.y) : 0;
  if (!s) { r.late++; w.unsure++; keep(w.marks, 1, 60) } else if (d <= NEARBY) { r.good++; keep(w.marks, 4, 60); r.emit('light', { road: w.i % 40 }) } else { r.lost++; w.wrong++; keep(w.marks, 3, 60); r.blame(`turn ${w.i + 1}: you said (${s[0].toFixed(1)}, ${s[1].toFixed(1)}), but Moss was at (${t.x.toFixed(1)}, ${t.y.toFixed(1)})`); r.emit('dark', { road: w.i % 40 }) }
};
/** A job that nobody can finish in time any more, or whose crate broke. */
const fail = (r: Run, t: Task, broke: boolean) => { const w = r.world, m: Mover | undefined = w.movers.find((q: Mover) => q.job === t), was = t.s; t.s = 4; if (m) { m.job = null; m.h.at.job = null; m.h.at.goal = null } if (broke) r.lost++; else { r.late++; r.blame(`job ${t.id} was not delivered in time. ${was === 1 && !m ? 'No machine ever took it' : m!.dead ? `${m!.name} has it and stands in the yard with no power` : m!.still > 25 ? `${m!.name} has it and has not moved for ${m!.still} beats` : `${m!.name} was still on the way`}`) } r.emit('lost', { road: t.id }) };
/** What happens when a machine stands on its goal. */
const arrive = (r: Run, m: Mover) => { const t = m.job; if (!t) return; if (t.s === 1 && m.at === t.from) { t.s = 2; m.h.at.goal = pair(t.to); r.emit('fetch', { n: 1 }) } else if (t.s === 2 && m.at === t.to) { t.s = 3; m.job = null; m.h.at.job = null; m.h.at.goal = null; r.world.wait += r.vm.now - t.at; r.world.done++; r.good++; r.emit('send', { road: t.id % 40, late: false }) } };
/** One beat: everybody steps at the same moment. */
const shift = (r: Run) => {
  const w = r.world, ms: Mover[] = w.movers, goes = ms.map(m => m.dead || m.hurt ? m.at : m.ask), bump = new Set<number>(), stay = (i: number) => { if (goes[i] !== ms[i].at) { goes[i] = ms[i].at; bump.add(i); return true } return false };
  for (let again = true; again;) { again = false; for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) if (goes[i] === goes[j] || goes[i] === ms[j].at && goes[j] === ms[i].at) { bump.add(i); bump.add(j); const a = stay(i), b = stay(j); if (a || b) again = true } }
  if (bump.size) { const names = [...bump].map(i => ms[i].name); w.bumps++; r.blame(`${names[0]} and ${names[1] ?? 'another machine'} walked into each other at (${ms[[...bump][0]].at % LW}, ${Math.floor(ms[[...bump][0]].at / LW)})`); r.emit('knock'); for (const i of bump) { ms[i].note = `In beat ${w.beats + 1} it bumped into something and stayed where it was`; ms[i].hurt = OUCH + 1; const t = ms[i].job; if (t && t.s === 2) fail(r, t, true) } }
  ms.forEach((m, i) => { const moved = goes[i] !== m.at; m.still = moved ? 0 : m.still + 1; if (m.hurt) m.hurt--; if (moved) { m.at = goes[i]; m.power--; m.h.at.at = pair(m.at) } if (m.at === m.home) m.power = Math.min(FULL, m.power + FILL); if (m.power <= 0 && !m.dead) { m.dead = true; m.power = 0; m.note = 'It has no power left'; r.blame(`${m.name} ran out of power at (${m.at % LW}, ${Math.floor(m.at / LW)}) and blocks the way`); r.emit('dark', { road: m.n }) } m.ask = m.at; m.h.at.power = m.power; arrive(r, m) });
  w.beats++; if (w.beats % 4 === 0) keep(w.hist, w.tasks.filter((t: Task) => t.s === 1 || t.s === 2).length, 80);
};

export const robotB: Night[] = [
  {
    id: 'follow-the-line', place: 'yard', words: ['Passed', 'Hit, slid or late', 'To pass'],
    title: 'Follow the line', job: 'Drive the fast cart along the painted line', need: [.95, .93, .96], sizes: ['1 trip, up to 2 m/s', '3 trips, up to 6 m/s', '7 trips, up to 9 m/s'], par: 257,
    brief: ['Marigold is the fastest cart in the yard. She follows a painted line from the crane to the gate, and on both sides of that line stand posts, 32 centimetres away. "Nine metres a second," says Tobias Rook, and he pats her on the lid. "Do not tell her. She gets ideas."', 'Twenty times a second your code looks along the line with CART.look(metres) and then gives an order with CART.drive(speed, bend). The bend is 1 divided by the radius of the circle: 0.5 drives a circle with a radius of 2 metres to the left, -0.5 the same to the right, 0 goes straight on. The wheels do not turn at once. They need about a seventh of a second to follow.', 'Pass the posts without touching them, and in time. The times are made for somebody who brakes before a bend and not in it. The load is tied at the front and at the back, but not at the sides: when speed * speed * bend stays above CART.grip, it slides off. Every trip has a new line and a new load.'], calls: [
      ['is_open()', 'free', 'True until the last post is passed'],
      ['CART', 'free', 'The cart: .speed and .top in m/s, .grip and .brake in m/s2, .spare (seconds in hand until the next post is late), .trip'],
      ['CART.look(metres)', '2 ticks', 'The spot on the line that many metres ahead: .front and .left tell where it is, in metres, as the cart sees it (.left is below zero on the right side). .bend is 1 / radius of the line there'],
      ['CART.drive(speed, bend)', '1 tick', 'The order for the wheels: metres a second, and 1 / radius of the circle to drive. It holds until the next order'],
      ['turn()', 'the rest of the turn', 'Let the cart roll until the next turn begins. A turn is 1,000 ticks, a twentieth of a second'],
    ],
    start: `# Look a little ahead. The further the line is to the left, the more we turn left.
while is_open():
    spot = CART.look(0.5)
    CART.drive(CART.top, 4 * spot.left)
    turn()
`,
    setup(r, w) {
      const trips: Trip[] = Array.from({ length: [1, 3, 7][w] }, (_, n) => { const line = paint(r, w), grip = +between(r, ...([[4, 4], [2.6, 3.4], [2.6, 4]][w] as [number, number])).toFixed(1), top = [2, 6, 9][w], ideal = pace(line, grip, top), gates: number[] = []; for (let i = 40; i < line.length; i += 40) gates.push(i); return { line, grip, top, gates, due: gates.map(i => ideal[i] * [2, 1.25, 1.07][w] + 1.5), ideal: ideal[ideal.length - 1] } });
      r.total = trips.reduce((n, t) => n + t.gates.length, 0); r.world = { trips, cart: {}, t: 0, off: 0, trail: [], offs: [], speeds: [], mays: [], snap: 0, far: 0, slides: 0, hits: 0, lifted: 0 };
      const h = r.world.h = new Host('cart', { trip: 0, spare: new Flt(0), speed: new Flt(0), top: new Flt(0), grip: new Flt(0), brake: new Flt(BRAKE) }); load(r, 0); r.dawn = Math.ceil((trips.reduce((n, t) => n + t.due[t.due.length - 1] + 7, 0) + 5) / TICK);
      h.at.look = method('look(metres)', (_v, [x]) => { const d = clip(num(x, 'the distance'), 0, 30); r.spend(2); roll(r); const s = r.world, c = s.cart, line = s.trips[s.trip].line, i = s.i + Math.round(d / STEP), p = line[Math.min(line.length - 1, i)], over = Math.max(0, i - line.length + 1) * STEP, dx = p.x + Math.cos(p.h) * over - c.x, dy = p.y + Math.sin(p.h) * over - c.y; return new Host('spot', { front: new Flt(dx * Math.cos(c.h) + dy * Math.sin(c.h) + bell(r) * .004), left: new Flt(-dx * Math.sin(c.h) + dy * Math.cos(c.h) + bell(r) * .004), bend: new Flt(over ? 0 : p.k) }) });
      h.at.drive = method('drive(speed, bend)', (_v, [a, b]) => { const v = num(a, 'the speed'), k = num(b, 'the bend'); r.spend(1); roll(r); const s = r.world; s.cart.askV = clip(v, 0, s.trips[s.trip].top); s.cart.askK = clip(k, -SHARP, SHARP); return null });
    },
    consts: r => ({ CART: r.world.h }),
    api: r => ({ turn: () => { rest(r, (Math.floor(r.vm.now / TURN) + 1) * TURN); roll(r); const w = r.world, t: Trip = w.trips[w.trip]; w.h.at.speed = new Flt(w.cart.v); w.h.at.spare = new Flt((t.due[Math.min(w.gate, t.due.length - 1)] ?? 0) - Math.max(0, w.t - w.begin)); return null } }),
    unit: 'seconds on the line', score: r => Math.round(r.world.t),
    view: r => {
      const w = r.world, W = 44, H = 20, v = new Array(W * H).fill(0), at = (x: number, y: number) => clip(Math.floor(y), 0, H - 1) * W + clip(Math.floor(x), 0, W - 1); for (const p of w.trips[w.trip].line) v[at(p.x, p.y)] = 1;
      for (const p of w.trail) { const i = at(p.x, p.y); if (v[i] !== 3) v[i] = p.bad ? 3 : 4 } v[at(w.cart.x, w.cart.y)] = 2;
      return [
        { kind: 'grid', label: `Trip ${w.trip + 1} of ${w.trips.length}. Grey: the line. Yellow: the cart. Blue: its track. Red: a post hit, or a load lost`, w: W, v },
        { kind: 'line', label: `Centimetres to the left (up) or right (down) of the line. Dashed: the posts. Hit so far: ${w.hits}`, v: w.offs.slice(), limit: WIDE * 100, v2: w.offs.map(() => -WIDE * 100) },
        { kind: 'line', label: `Speed in m/s. Dashed: the most that this bend allows. Loads lost: ${w.slides}. Late: ${r.late}`, v: w.speeds.slice(), v2: w.mays.slice() },
      ];
    },
    hints: ['Look at the second panel while the cart is fast. The curve swings from post to post, and each swing is bigger than the last. Then look at it in a corner. What is different there?', 'The wheels follow your order a little late. At 9 m/s the cart has rolled more than a metre before they are where you want them. What does it help to look at a spot that is only half a metre away? And in a tight corner at 1 m/s, what happens if you steer at a spot three metres away?', 'Measure the way ahead in seconds, not in metres: half a second at full speed is far, half a second in a corner is near. The circle that starts in your own direction and goes through a spot has the bend 2 * left / (front * front + left * left). The speed needs its own look ahead: for every bend on the next ten metres or so, how fast may you be now and still brake in time? From v * v = 2 * brake * distance you know how much speed you can lose on the way.', 'spot = CART.look(max(0.6, ... * CART.speed))\nbend = 2 * spot.left / (...)\n\nspeed = CART.top\nfor i in range(24):\n    d = i / 2               # half a metre at a time, or the bend begins before you see it\n    b = abs(CART.look(d).bend)\n    if b:\n        slow = ...          # speed * speed that the load can stand in that bend, with some room\n        speed = min(speed, sqrt(slow + 2 * ... * d))\nCART.drive(speed, bend)'],
    card: { name: 'Pure pursuit with a look-ahead that grows with speed', plain: 'Steer on the circle that leads to a spot ahead on the path. A near spot corrects hard and starts to swing, because the steering has a delay. A far spot is calm and cuts the corners. So keep the distance in seconds about the same, and slow down before the bend.', work: 'Warehouse carts, tractors that steer by satellite and small self-driving cars use this rule. It comes from robot vehicles at Carnegie Mellon in the 1980s. Nav2, the navigation package for ROS robots, has a version that stretches the look-ahead with the speed and brakes for curves. The swing is the same thing that makes any control loop unstable: a delay, and a correction that is too strong for it. Here the wheels never slip sideways, and the look along the line is almost perfect. Real cameras are late too, and that delay adds up with the one in the steering.', practise: 'Write the cart in 30 lines of Python: x, y, direction, and a bend that follows the order with a delay of 0.15 seconds. Draw its track for a look-ahead of 0.5, 1, 2 and 4 metres at two speeds.', say: 'Your robot swings on long straights and cuts tight corners. The team argues whether the look-ahead should be longer or shorter. What do you tell them?', twist: 'The line ends in a parking bay, and the cart must stop there with its nose in the right direction. Pure pursuit only promises to reach the spot. Look up the Stanley controller, and then model predictive control: it tries out many futures and drives the best one.' },
    found: ['Seven loads stand at the gate, and not one post has a scratch. Tobias walks round Marigold with a lamp. "Did she say anything in the bends?" he asks.', 'The painted line does not stop at the gate. It goes on over the quay, down the steps, and ends at the water. "They were going to finish that part in spring," says Tobias.'],
  },
  {
    id: 'through-the-yard', place: 'yard', words: ['Brought in time', 'Late', 'To bring'],
    title: 'Through the yard', job: 'Lead a wide machine through a crowded yard', need: [1, .9, .9], sizes: ['3 crates', '10 crates', '15 crates'], par: 1187489,
    brief: ['Pip carries crates on four legs. Tobias Rook made the legs himself and is proud of them, but the elbows stick out. "I know, I know," he tells Pip. "Next year." When a wall or a crate is next to its square, also across a corner, Pip has to squeeze past sideways.', 'A step takes 800 ticks on open ground and 2,400 in the mud. If an elbow touches something, it takes 2,400 more. A step into a crate costs 45,000: Pip sits down, thinks about it, and gets up again. Your own thinking takes time too. Every look at the map and every heap or list you use costs ticks, as always.', 'Bring each crate to PIP.goal before PIP.due. The time you save on one crate helps the next. But other people work here at night, and they put things down in doorways while Pip is on its way. Pip sees everything within 7 squares, and news() tells you what has changed. When a crate is delivered, somebody clears the doorways again.'], calls: [
      ['is_open()', 'free', 'True until the last crate is delivered'],
      ['clock()', 'free', 'The tick it is now'],
      ['PIP', 'free', 'The machine: .at and .goal are squares such as (3, 14), .due is the last good tick for this crate'],
      ['WIDTH', 'free', 'How many squares the yard has from west to east'],
      ['HEIGHT', 'free', 'How many from north to south. (0, 0) is a corner of the outer wall'],
      ['ground(square)', '1 tick', "What Pip knows about a square: '.' open, '~' mud, '#' wall, 'o' crate"],
      ['room(square)', '1 tick', '0 if something stands there, 1 if an elbow would touch something, 2 if there is room on all sides'],
      ['step(square)', '800 ticks or more', 'Walk to one of the four squares next to Pip. Gives False if a crate stood there and Pip did not move'],
      ['news()', '1 tick', 'A list of the squares that changed on the map since you last asked. Usually empty'],
    ],
    start: `# Spread out from Pip in rings until the goal is found. That is a shortest way.
from collections import deque

def plan(start, goal):
    before = {start: None}
    edge = deque([start])
    while goal not in before:
        x, y = here = edge.popleft()
        for near in [(x + 1, y), (x, y + 1), (x - 1, y), (x, y - 1)]:
            if near not in before and ground(near) in '.~':
                before[near] = here
                edge.append(near)
    way = []
    while goal != start:
        way.append(goal)
        goal = before[goal]
    way.reverse()
    return way

while is_open():
    for square in plan(PIP.at, PIP.goal):
        if not step(square):
            break
`,
    setup(r, w) {
      const g: string[] = Array.from({ length: YW * YH }, (_, i) => i % YW === 0 || i % YW === YW - 1 || i < YW || i >= YW * (YH - 1) ? '#' : '.'), doors: number[][] = [], put = (x: number, y: number, c: string) => { const i = y * YW + x; if (g[i] === '.') g[i] = c };
      const walls = [[24], [12, 24, 36], [12, 24, 36]][w];
      for (const x of walls) { for (let y = 1; y < YH - 1; y++) g[y * YW + x] = '#'; const ys = shuffle([3, 9, 15, 20], r.rnd).slice(0, 3), wide = Math.floor(r.rnd() * 3); ys.forEach((y, k) => { const d = (k === wide ? [y - 1, y, y + 1] : k === (wide + 1) % 3 ? [y - 1, y, y + 1] : [y]).map(q => q * YW + x); d.forEach(c => g[c] = '.'); doors.push(d) }) }
      const near = (x: number, y: number) => doors.some(d => d.some(c => Math.abs(c % YW - x) < 3 && Math.abs(Math.floor(c / YW) - y) < 3));
      for (let n = [3, 12, 16][w], tries = 400; n && tries; tries--) { const x = 2 + Math.floor(r.rnd() * (YW - 6)), y = 2 + Math.floor(r.rnd() * (YH - 5)), a = 1 + Math.floor(r.rnd() * 3), b = 1 + Math.floor(r.rnd() * 3); if (near(x, y) || near(x + a, y + b)) continue; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) put(x + i, y + j, 'o'); n-- }
      for (let n = [1, 4, 6][w]; n; n--) { const x = 2 + Math.floor(r.rnd() * (YW - 8)), y = 2 + Math.floor(r.rnd() * (YH - 6)); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i - 2.5) ** 2 / 8 + (j - 1.5) ** 2 / 3 < 1.1) put(x + i, y + j, '~') }
      // Some goals stand in a bay with a mouth of one square.
      const pool = shuffle(Array.from({ length: YW * YH }, (_, i) => i).filter(i => g[i] === '.' && !tight(g, i) && !doors.some(d => d.some(c => apart(c, i) < 4))), r.rnd), bays: number[] = [];
      for (const c of pool.slice()) if (bays.length < [0, 4, 5][w] && bays.every(b => apart(b, c) > 5) && [-2, -1, 0, 1, 2].every(i => [-2, -1, 0, 1, 2].every(j => g[c + i + j * YW] === '.'))) { bays.push(c); for (const d of [-YW - 1, -YW, -YW + 1, -1, 1, YW - 1, YW + 1]) g[c + d] = '#' }
      const N = [3, 10, 15][w], jobs: Job[] = [], free = pool.filter(c => open(g, c) && !tight(g, c)); let at = free[0], k = 1, bay = 0;
      for (let i = 0; i < N; i++) {
        let to = at, way: number[] | null = null; for (let t = 0; t < 400 && !way; t++) { to = w && i % 2 && t < 9 ? bays[bay++ % bays.length] : free[k++ % free.length]; const far = Math.abs(to % YW - at % YW); if (far < 13 || far > 24) continue; way = cheapest(g, at, to) } if (!way) break;
        const shut = [[], i % 2 ? [3] : [], [3, 13]][w], real = g.slice(); let know = g.slice(), time = opened * 55, here = at, steps = 0; // how long a good walker needs
        while (here !== to) {
          here = way!.shift()!; time += price(real, here); steps++; if (shut.includes(steps)) shutDoor(real, doors, here, to)?.forEach(c => real[c] = 'o');
          if (real.some((c, q) => c !== know[q] && apart(q, here) <= SEES)) { know = real.slice(); way = cheapest(know, here, to)!; time += opened * 55 }
        }
        jobs.push({ from: at, to, due: 0, shut, best: time }); at = to;
      }
      let sum = 0; const some = jobs.reduce((n, j) => n + j.best, 0) / jobs.length * .4; for (const j of jobs) j.due = Math.round((sum += j.best) * [1.9, 1.2, 1.15][w] + some);
      r.total = jobs.length; r.world = { g, know: g.slice(), jobs, i: 0, at: jobs[0].from, steps: 0, began: 0, fresh: [] as number[], piles: [] as number[][], doors, looked: new Set<number>(), red: new Set<number>(), use: [0, 0, 0, 0], hist: [], h: new Host('machine', {}) }; aim(r); r.dawn = Math.round(jobs[jobs.length - 1].due * 2 + 300000);
    },
    consts: r => ({ PIP: r.world.h, WIDTH: YW, HEIGHT: YH }),
    api: r => ({
      clock: vm => vm.now,
      ground: (_v, [s]) => { const c = square(s, 'ground'); r.spend(1); const w = r.world; if (c < 0) return '#'; w.looked.add(c); return w.know[c] },
      room: (_v, [s]) => { const c = square(s, 'room'); r.spend(1); const w = r.world, k = w.know; if (c < 0) return 0; w.looked.add(c); return !open(k, c) ? 0 : tight(k, c) ? 1 : 2 },
      news: () => { r.spend(1); const w = r.world, f = w.fresh; w.fresh = []; return new List(f.map((c: number) => new Tuple([c % YW, Math.floor(c / YW)]))) },
      step: (_v, [s]) => {
        const w = r.world, c = square(s, 'step'), j: Job = w.jobs[w.i]; if (c < 0 || !SIDES.includes(c - w.at)) raise('ValueError', `Pip stands on (${w.at % YW}, ${Math.floor(w.at / YW)}) and can only step to one of the four squares next to it, not to ${c < 0 ? 'a place outside the yard' : `(${c % YW}, ${Math.floor(c / YW)})`}`);
        if (w.g[c] === '#') raise('ValueError', `(${c % YW}, ${Math.floor(c / YW)}) is a wall`); if (w.lookedOld !== w.steps) { w.lookedOld = w.steps; w.show = w.looked; w.looked = new Set() }
        if (w.g[c] === 'o') { r.spend(BUMP); w.use[3] += BUMP; see(r, c); r.emit('knock'); return false }
        const p = price(w.g, c), t = tight(w.g, c); r.spend(p); w.use[t ? 2 : 1] += p; if (t) w.red.add(c); w.at = c; w.steps++; if (j.shut.includes(w.steps)) { const d = shutDoor(w.g, w.doors, c, j.to); if (d) { d.forEach(q => w.g[q] = 'o'); w.piles.push(d) } } sight(r); r.emit('sign', { road: c % 40 });
        if (c === j.to) { const now = r.vm.now; keep(w.hist, Math.round((j.due - now) / 1000), 20); if (now > j.due) { r.late++; r.blame(`crate ${w.i + 1} came ${Math.round((now - j.due) / 1000)} thousand ticks late`); r.emit('send', { road: w.i, late: true }) } else { r.good++; r.emit('send', { road: w.i, late: false }) } w.i++; if (w.i < w.jobs.length) aim(r) }
        else w.h.at.at = new Tuple([c % YW, Math.floor(c / YW)]);
        return true;
      },
    }),
    view: r => {
      const w = r.world, j: Job = w.jobs[Math.min(w.i, w.jobs.length - 1)], v = w.know.map((c: string) => c === '#' || c === 'o' ? 5 : c === '~' ? 1 : 0); for (const c of w.looked.size > 8 ? w.looked : w.show ?? []) if (v[c] < 2) v[c] = 4; for (const c of w.red) v[c] = 3; v[j.to] = 2; v[w.at] = 2;
      const u = w.use, use = [r.vm.now - w.began - u[1] - u[2] - u[3], u[1], u[2], u[3]].map(x => Math.round(Math.max(0, x) / 1000));
      return [
        { kind: 'grid', label: 'Blue: squares your last plan looked at. Grey: mud. Red: elbow touched. Yellow: Pip and goal', w: YW, v },
        { kind: 'bars', label: `Crate ${Math.min(w.i + 1, w.jobs.length)}: where the time goes, in thousands of ticks`, v: use, names: ['thinking', 'walking freely', 'squeezing', 'sitting down'], bad: use[3] ? [3] : [] },
        { kind: 'bars', label: 'Time in hand at each delivery, in thousands of ticks. Below zero is late', v: w.hist.slice(), bad: w.hist.flatMap((x: number, i: number) => x < 0 ? [i] : []) },
      ];
    },
    hints: ['The second panel shows where the time goes. A short way along a wall is all squeezing. And look at the blue squares in the first panel: how much of the yard did your plan look at that Pip will never go near?', 'The way with the fewest steps is not the way with the least time. What does each square really cost Pip? And if you ban every square where an elbow touches, how do you get through a door that is one square wide?', 'Search for the cheapest way instead of the shortest: a heap, with the price of each square added up. To look at less of the yard, order the heap by the price so far plus the least that is still to come. You know that least without looking: it is the number of rows and columns to the goal, one open step each. And when news() tells you something, the old plan is only a memory. Make a new one from where Pip stands.', 'def price(square):       # in open steps\n    space = room(square)\n    if space == 0:\n        return None\n    ...                  # mud is 3 times as slow, a touching elbow adds 3\n\n# heap of (price so far + ..., price so far, square)\n# take the first one out, stop when it is the goal\n\nwhile is_open():\n    news()\n    for square in plan(PIP.at, PIP.goal):\n        if not step(square) or ...:\n            break'],
    card: { name: 'A* on a cost map, with inflation and replanning', plain: 'Give every square a price, and make squares near walls dear instead of forbidden. Search by price so far plus a guess of the rest that is never too high. When the map changes, plan again from where you are.', work: 'Robots do this in warehouses and hospitals. In ROS, Nav2 keeps a cost map and "inflates" the walls, so that the way stays clear of them, and it makes a new plan again and again while the robot moves. A* was published in 1968 by the people who built the robot Shakey. Games use it for everything that walks. Only the guess makes it different from Dijkstra: with a guess of zero you get Dijkstra, and it looks at the whole yard. Here all steps go in four directions and the price of a square is simple. Real cost maps fall off slowly with the distance to the wall.', practise: 'LeetCode 1091, 1631 and 2290. Solve the first one with a queue, then with A*, and count how many squares each of them takes out.', say: 'What must be true of the guess, so that the first way A* finds is the cheapest? What do you gain and what do you lose if you double the guess?', twist: 'Pip plans everything again when one crate moves. D* Lite keeps the old search and repairs only the part that changed. When is that worth the trouble?' },
    found: ['Pip puts the last crate down and folds its legs. Tobias oils the elbows, one after the other, and explains each of them to Pip.', 'One of the crates was not on any list. It holds eleven left gloves, all new, and a bill for twenty-two. "I will not ask," says Tobias, and he puts the lid back on.'],
  },
  {
    id: 'a-thousand-guesses', place: 'yard', words: ['Right', 'Wrong or not sure', 'Turns to come'],
    title: 'A thousand guesses', job: 'Find out where the sweeper is, in the dark', need: [.8, .5, .5], sizes: ['1 half, 40 turns', '2 halves, 110 turns', '2 halves, 150 turns'], par: 820192,
    brief: ['Moss sweeps the drying house at night. The man who built that house had drawings for one half only, so he built it twice, side by side. It is dark, and Moss does not know where it is. It counts its own steps, and it has four small lamps that measure how far it is to the next wall in the east, south, west and north, up to REACH metres.', 'Call walk() for each turn, and then say where Moss is with say(x, y), no more than 1.2 metres wrong. If you cannot know, say nothing. That turn does not count for you, but a wrong place is worse: Tobias sends the boy there with the oil can, and the boy accepts only ALLOWED wrong ways in a night.', 'Nothing here is exact. The steps slip a little. Sometimes a person walks through the light, and a lamp measures too short. And some nights people need the passage: they pick Moss up and put it down in another room. Moss does not notice.'], calls: [
      ['is_open()', 'free', 'True until the last turn is over'],
      ['walk()', 'the rest of the turn', 'Wait until Moss has walked. Gives .east and .south, the metres its legs counted since the last call (below zero for west and north), and .seen, the four distances: east, south, west, north. A turn has 30,000 ticks. If you need longer, Moss walks on without you'],
      ['is_free(x, y)', '1 tick', 'True if a machine can stand there. False in a wall'],
      ['fits(places)', '1 tick for each place', 'Takes a list of places such as [(3.5, 2.0), (8.1, 9.4)]. Gives a list of numbers from 0 to 1: how well the distances that Moss sees now fit each place. In a wall it is almost 0'],
      ['say(x, y)', '10 ticks', 'Say where Moss is now. You may say it again in the same turn, and then only the last one counts'],
      ['WIDTH', 'free', 'The size of the house in metres from west to east. x goes to the east'],
      ['HEIGHT', 'free', 'The same from north to south. y goes to the south'],
      ['REACH', 'free', 'How far the lamps can measure, in metres'],
      ['ALLOWED', 'free', 'How many wrong answers the boy accepts tonight'],
    ],
    start: `# Try every place in the house and take the one that fits best to what Moss sees now.
places = [(x + 0.5, y + 0.5) for x in range(WIDTH) for y in range(HEIGHT) if is_free(x, y)]

while is_open():
    turn = walk()
    fit = fits(places)
    best = fit.index(max(fit))
    say(*places[best])
`,
    setup(r, w) {
      const h = house(w), W = h[0].length, free: number[] = [], N = [40, 110, 150][w], turns: Turn[] = [], lifts = [[], [.45], [.2, .4, .6, .8]][w].map(f => Math.round(N * (f + r.rnd() * .06))); h.forEach((row, y) => { for (let x = 0; x < W; x++) if (row[x] === '.') free.push(y * W + x) });
      const way = (a: number, b: number) => { const prev = new Map([[b, -1]]), q = [b]; for (const c of q) { if (c === a) break; for (const d of [1, -1, W, -W]) if (h[Math.floor((c + d) / W)][(c + d) % W] === '.' && !prev.has(c + d)) { prev.set(c + d, c); q.push(c + d) } } const out: number[] = []; for (let c = prev.get(a)!; c >= 0; c = prev.get(c)!) out.push(c); return out };
      const rooms = free.filter(c => Math.floor(c / W) < 4 || Math.floor(c / W) > 7), some = (a: number[]) => a[Math.floor(r.rnd() * a.length)]; let at = some(rooms), path: number[] = [], x = at % W + .5, y = Math.floor(at / W) + .5, ox = 0, oy = 0;
      for (let i = 0; i < N; i++) {
        const lift = lifts.includes(i), px = x, py = y; if (lift) { let c = at; while (Math.abs(c % W - at % W) < 6) c = some(rooms); at = c; path = [] } else { while (!path.length) path = way(at, some(rooms)); at = path.shift()! }
        ox = clip(ox * .8 + bell(r) * .12, -.4, .4); oy = clip(oy * .8 + bell(r) * .12, -.4, .4); x = at % W + .5 + ox; y = Math.floor(at / W) + .5 + oy;
        const real = look(h, x, y)!; turns.push({ x, y, dx: lift ? 0 : (x - px) * (1 + bell(r) * .1) + bell(r) * .05, dy: lift ? 0 : (y - py) * (1 + bell(r) * .1) + bell(r) * .05, seen: real.map(d => r.rnd() < [0, .08, .08][w] ? between(r, .1, d) : clip(d + bell(r) * [.1, .25, .25][w], 0, REACH)), moved: lift });
      }
      r.total = N; r.dawn = (N + 3) * ASK; r.world = { h, W, turns, i: -1, asked: [] as number[], show: [] as number[], said: null, marks: [] as number[], wrong: 0, unsure: 0, slow: 0, allowed: [8, 20, 18][w] };
    },
    consts: r => ({ WIDTH: r.world.W, HEIGHT: HH, REACH, ALLOWED: r.world.allowed }),
    api: r => ({
      walk: () => {
        const w = r.world, n = w.turns.length; judgeTurn(r); let next = w.i + 1, dx = 0, dy = 0; if (next >= n) return null; rest(r, (next + 1) * ASK);
        while (next < n - 1 && r.vm.now > (next + 1) * ASK + ASK / 2) { dx += w.turns[next].dx; dy += w.turns[next].dy; next++; r.late++; w.slow++; keep(w.marks, 3, 60); r.blame('your last answer took longer than a turn, and Moss walked on') }
        w.i = next; const t: Turn = w.turns[next]; dx += t.dx; dy += t.dy; w.show = w.asked; w.asked = []; w.said = null; r.emit('sign', { road: next % 40 }); return new Host('turn', { east: new Flt(dx), south: new Flt(dy), seen: new Tuple(t.seen.map(d => new Flt(d))) });
      },
      fits: (vm, [a]) => {
        if (a instanceof Tuple && a.a.length === 2 && !(a.a[0] instanceof Tuple)) a = new List([a]); if (!(a instanceof List || a instanceof Tuple)) raise('TypeError', `fits() needs a list of places such as [(3.5, 2.0), (8.1, 4.4)], not ${typeName(a ?? null)}`); const w = r.world; if (w.i < 0) raise('RuntimeError', 'Moss has not looked around yet. Call walk() first'); r.spend(a.a.length + 1); w.asked = [];
        const seen = w.turns[w.i].seen; return new List(a.a.map((p: Val) => { if (!(p instanceof Tuple || p instanceof List) || p.a.length !== 2) return raise('TypeError', `fits() needs places such as (3.5, 2.0), not ${typeName(p)}`); const x = num(p.a[0], 'x'), y = num(p.a[1], 'y'), d = look(w.h, x, y); if (!d) return new Flt(1e-6); w.asked.push(Math.floor(y) * w.W + Math.floor(x)); return new Flt(d.reduce((q, z, k) => q * (.1 + .9 * Math.exp(-((z - seen[k]) ** 2) / .4)), 1)) }));
      },
      is_free: (_v, [a, b]) => { r.spend(1); return !!look(r.world.h, num(a, 'x'), num(b, 'y')) },
      say: (_v, [a, b]) => { const x = num(a, 'x'), y = num(b, 'y'); if (r.world.i < 0) raise('RuntimeError', 'Moss has not walked yet. Call walk() first'); r.spend(10); r.world.said = [x, y]; if (r.world.i === r.world.turns.length - 1) judgeTurn(r); return null },
    }),
    judge: r => { const w = r.world, max = w.allowed; return w.wrong > max ? `${w.wrong} wrong places, and Tobias allows ${max}` : '' },
    view: r => {
      const w = r.world, v = w.h.join('').split('').map((c: string) => c === '#' ? 5 : 0), t: Turn = w.turns[Math.max(0, w.i)]; for (const c of w.asked.length > w.show.length ? w.asked : w.show) v[c] = 1;
      const s = w.said; if (s) { const c = Math.floor(s[1]) * w.W + Math.floor(s[0]); if (v[c] !== undefined) v[c] = Math.hypot(s[0] - t.x, s[1] - t.y) <= NEARBY ? 4 : 3 } v[Math.floor(t.y) * w.W + Math.floor(t.x)] = 2;
      return [
        { kind: 'grid', label: 'Yellow: Moss. Grey: places you asked about. Blue: your right answer. Red: your wrong answer', w: w.W, v },
        { kind: 'grid', label: `Your last answers. Blue: right. Grey: you said nothing. Red: wrong (${w.wrong}, and ${w.allowed} are allowed)`, w: 30, v: w.marks.length ? w.marks.slice() : [0] },
        { kind: 'cells', label: 'What the four lamps measure now, in metres', v: ['east', 'south', 'west', 'north'].map((n, i) => `${n} ${(w.i < 0 ? 0 : t.seen[i]).toFixed(1)}`) },
      ];
    },
    hints: ['Look where the red answers are. Very often they are in the same corner of the same room, but in the other half of the house. The lamps cannot see the difference. What does Moss know besides the lamps?', 'One look fits two rooms. But ten looks and the steps between them fit only one way through the house. So do not decide too early. How could you keep many possible places in your hands at once, and let each of them walk with Moss?', 'Begin with some hundred guesses, spread over the whole house. In each turn move them all by the steps that Moss counted, each with a small error of its own. Ask how well they fit. Then draw a new set from them: a guess that fits well is taken many times, a bad one hardly ever. Speak only when most of the guesses stand together. Two groups in two rooms have an average too, and it lies in the wall. And when somebody carries Moss away, all your guesses are in the wrong room. Who could be in the right one?', 'guesses = [...]                     # anywhere in the house\nwhile is_open():\n    turn = walk()\n    guesses = [(x + turn.east + gauss(0, 0.15), ...) for x, y in guesses]\n    weights = fits(guesses)\n    guesses = choices(guesses, weights, k=...)\n    # are most of them near one place? Then say it\n    guesses += ...                  # some strangers, in case somebody carried Moss'],
    card: { name: 'Particle filter (Monte Carlo localisation)', plain: 'Keep many guesses instead of one answer. Move them, weigh them by what the sensors see, and draw new ones where the weight is. The crowd shows both the place and how sure you are.', work: 'ROS robots have used this for many years to find themselves on a map: the package is called AMCL. It was published for robots in 1999. A robot that is moved without noticing is really called the kidnapped robot problem, and a few random strangers in each turn are a normal answer to it. The same filter tracks people in video and ships on radar. A Kalman filter keeps one hill of belief, so it cannot say "this room or that one". Here Moss always knows where north is. Real robots must guess their direction too, and that needs many more guesses.', practise: 'Write it for a corridor of 100 metres with three doors that look the same. The robot only sees "door" or "wall". Print the guesses as a row of 100 numbers after each step.', say: 'Why do you draw new guesses at all, and do not just keep the weights? And why can a correct filter with 50 guesses lose the right place?', twist: 'You need a thousand guesses in the first turns and fifty later. How could the program notice how many it needs? And in a small house you could keep one number for every square metre instead, and never draw anything. When does that stop working?' },
    found: ['In the morning the boy comes back with the oil can. He says that he went the right way almost every time, and that Moss was not surprised to see him.', 'The two halves of the drying house are the same down to the hooks on the walls. Only one hook, in the eastern half, has something on it: a coat, still damp at the hem. "Sea fog," says Tobias. "It gets into everything."'],
  },
  {
    id: 'the-night-shift', boss: true, storm: .7, place: 'yard', words: ['Delivered', 'Late or broken', 'To deliver'],
    title: 'The night shift', job: 'Run all the machines in the yard at once', need: [1, .9, .95], sizes: ['2 machines, 6 crates', '6 machines, 30 crates', '10 machines, 60 crates'], par: 54,
    brief: ['"Ten machines, and the lanes are one square wide," says Tobias Rook. "I have told them all to be polite to each other. That was a mistake." He would like to sleep tonight. The yard is yours.', 'Jobs come in all night. give(machine, job) hands one out. The machine goes to job.start, where it picks up a crate, and then to job.end. machine.goal always says where it has to go next. With go(machine, square) you order a step to a square beside it, and beat() lets all machines step at the same moment. A machine may step onto a square that another one leaves in that beat.', 'If two machines want the same square, or if they want to change places, they run into each other. Crates in their arms break, and both sit down for 6 beats. Each step uses one unit of power. At home a machine gets 10 units in each beat. A machine without power stands where it is until the morning.', 'Deliver every crate before job.due. Homes and crates are in the bays beside the lanes, and every machine has its own home. A machine in a bay blocks no lane. A machine in a lane does.'], calls: [
      ['is_open()', 'free', 'True until every job is delivered or lost'],
      ['clock()', 'free', 'The tick it is now'],
      ['MACHINES', 'free', 'All machines. Each has .id (from 0), .name, .at and .home (squares such as (4, 2)), .power (at most 240), .job and .goal (None without a job)'],
      ['jobs()', '1 tick', 'A list of the jobs that no machine has yet, oldest first. Each has .id, .start, .end and .due'],
      ['give(machine, job)', '1 tick', 'Give a job to a machine that has none. False if the time of that job has just run out'],
      ['go(machine, square)', '1 tick', 'The step for the next beat: one of the four squares beside the machine. Without an order it stands still'],
      ['beat()', '20,000 ticks', 'All machines step at once. Crates are picked up and put down by themselves. Your own thinking between two beats comes on top'],
      ['way(a, b)', '20 ticks', 'The way-finder of the last nights: a list of the squares of a shortest way from a to b, without a itself. It knows nothing about the other machines'],
      ['far(a, b)', '1 tick', 'How many steps that way has'],
      ['YARD', 'free', "The map, a row of texts. YARD[y][x] is '#' for a wall, '.' for a lane, 'o' for a bay"],
    ],
    start: `# Everybody takes the shortest way, and waits politely while the next square is taken.
while is_open():
    taken = {m.at for m in MACHINES}
    for m in MACHINES:
        if not m.job:
            for job in jobs():
                give(m, job)
                break
        way_there = way(m.at, m.goal or m.home)
        if way_there and way_there[0] not in taken:
            go(m, way_there[0])
            taken.add(way_there[0])
    beat()
`,
    setup(r, w) {
      const { g, bays } = lanes(), K = [2, 6, 10][w], N = [6, 30, 60][w], all = shuffle(bays.slice(), r.rnd), homes = all.splice(0, K), names = shuffle(['Alder', 'Birch', 'Coal', 'Dove', 'Elm', 'Flint', 'Gull', 'Moth', 'Iris', 'Jet', 'Kelp', 'Lark'], r.rnd), dist = new Map(bays.map(b => [b, spread(g, b)])), tasks: Task[] = []; let at = 0; const next = () => { const c = all.splice(Math.floor(r.rnd() * 8), 1)[0]; all.push(c); return c }; // a bay that was used rests for a while
      for (let i = 0; i < N; i++) { const from = next(), to = next(); tasks.push({ h: null as any, id: i + 1, from, to, at: Math.round(at), due: 0, s: 0 }); at += [130, 11.5, 5.5][w] * BEAT * (.4 + 1.2 * r.rnd()) }
      for (const t of tasks) { t.due = t.at + [300, 400, 500][w] * BEAT; t.h = new Host('job', { id: t.id, start: pair(t.from), end: pair(t.to), due: t.due }) }
      const movers: Mover[] = homes.map((c, n) => ({ h: new Host('machine', { name: names[n], id: n, at: pair(c), home: pair(c), goal: null, power: FULL, job: null }), n, name: names[n], at: c, ask: c, home: c, power: FULL, job: null, hurt: 0, still: 0, dead: false, note: '' }));
      r.total = N; r.dawn = tasks[N - 1].due + 10 * BEAT; r.world = { g, dist, movers, tasks, beats: 0, bumps: 0, wait: 0, done: 0, red: [] as number[], hist: [] as number[] };
    },
    consts: r => ({ MACHINES: new Tuple(r.world.movers.map((m: Mover) => m.h)), YARD: new Tuple(Array.from({ length: LH + 1 }, (_, y) => r.world.g.slice(y * LW, y * LW + LW).join(''))) }),
    api: r => {
      const w = () => r.world, mover = (h: Val, f: string): Mover => w().movers.find((m: Mover) => m.h === h) ?? raise('TypeError', `${f}() needs a machine from MACHINES, not ${typeName(h ?? null)}`);
      const cell = (x: Val, f: string) => { if (!(x instanceof Tuple || x instanceof List) || x.a.length !== 2) raise('TypeError', `${f}() needs a square such as (3, 4), not ${typeName(x ?? null)}`); const a = int(x.a[0], 'x'), b = int(x.a[1], 'y'); if (a < 0 || b < 0 || a >= LW || b > LH || w().g[b * LW + a] === '#') raise('ValueError', `no machine can stand on (${a}, ${b})`); return b * LW + a };
      const to = (c: number) => { const d = w().dist; if (!d.has(c)) d.set(c, spread(w().g, c)); return d.get(c) };
      const look = () => { for (const t of w().tasks as Task[]) { if (!t.s && t.at <= r.vm.now) t.s = 1; if (t.s && t.s < 3 && r.vm.now > t.due) fail(r, t, false) } };
      return {
        clock: vm => vm.now,
        jobs: () => { r.spend(1); look(); return new List(w().tasks.filter((t: Task) => t.s === 1 && !w().movers.some((m: Mover) => m.job === t)).map((t: Task) => t.h)) },
        give: (_v, [a, b]) => { const m = mover(a, 'give'), t: Task = w().tasks.find((t: Task) => t.h === b) ?? raise('TypeError', `give() needs a job from jobs(), not ${typeName(b ?? null)}`); r.spend(1); look(); if (m.job) raise('ValueError', `${m.name} already has job ${m.job.id}`); if (t.s === 4) return false; if (t.s > 1 || !t.s || w().movers.some((q: Mover) => q.job === t)) raise('ValueError', `job ${t.id} is not free any more`); m.job = t; m.h.at.job = t.h; m.h.at.goal = pair(t.from); arrive(r, m); return true },
        go: (_v, [a, b]) => { const m = mover(a, 'go'), c = cell(b, 'go'); r.spend(1); if (c !== m.at && !(Math.abs(c - m.at) === LW || Math.abs(c - m.at) === 1)) raise('ValueError', `${m.name} stands on (${m.at % LW}, ${Math.floor(m.at / LW)}) and cannot reach (${c % LW}, ${Math.floor(c / LW)}) in one step. ${m.note}`); m.ask = c; return null },
        way: (_v, [a, b]) => { let c = cell(a, 'way'); const d = to(cell(b, 'way')), out: Val[] = []; r.spend(20); while (d[c]) { c = [1, LW, -1, -LW].map(k => c + k).find(n => d[n] === d[c] - 1)!; out.push(pair(c)) } return new List(out) },
        far: (_v, [a, b]) => { r.spend(1); return to(cell(b, 'far'))[cell(a, 'far')] },
        beat: () => { rest(r, r.vm.now + BEAT); shift(r); look(); return null },
      };
    },
    unit: 'beats from order to delivery, on average', score: r => Math.round(r.world.wait / Math.max(1, r.world.done) / BEAT),
    view: r => {
      const w = r.world, v = w.g.slice(0, LW * (LH + 1)).map((c: string) => c === '#' ? 5 : 0); for (const t of w.tasks as Task[]) if (t.s === 1) v[t.from] = 1; for (const m of w.movers as Mover[]) v[m.at] = m.dead || m.hurt || m.still > 25 && m.job ? 3 : m.at === m.home ? 4 : 2;
      return [{ kind: 'grid', label: 'Grey: crate waits. Yellow: machine. Blue: machine at home. Red: stuck, hurt or without power', w: LW, v }, { kind: 'bars', label: 'Power. Marked: has a job. Red: less than 30 steps left', v: w.movers.map((m: Mover) => m.power), names: w.movers.map((m: Mover) => m.name), max: FULL, bad: w.movers.flatMap((m: Mover, i: number) => m.power < 30 ? [i] : []), mark: w.movers.flatMap((m: Mover, i: number) => m.job ? [i] : []) }, { kind: 'line', label: `Open jobs. ${w.done} delivered, ${r.late} too late, ${r.lost} broken. Crashes: ${w.bumps}`, v: w.hist.slice() }];
    },
    hints: ['Find two red machines in the same lane. They stand nose to nose, and each waits until the other one is gone. Behind them the next ones are already waiting. Nobody did anything wrong. So what is missing?', 'Looking at the yard as it is now is not enough. When a machine enters a lane, another one may come in at the far end ten beats later. You know where every machine wants to go. What could you write down, so that the second machine can see the first one coming? Or could the lanes themselves have a rule that makes a meeting impossible?', 'One answer is a timetable. Plan one machine after the other, and write into a dict which square it has in which beat. The next machine searches through squares and beats together: it may also wait for a beat, it may not use a square that is taken in that beat, and it may not change places with anybody. Its last square must stay free for as long as it stands there. Another answer is one direction for each lane. The ways are longer, but nobody meets nose to nose. Only at a bay two can still wait for each other for ever: one inside who wants out, and one outside who wants in. So never stop in front of a full bay, drive round once more. For the power: before a machine takes a job, does it reach the start, the end and its home?', '# search over (square, beat). The heap is ordered by\n#   beats so far + far(square, goal)\nfor square in (stay, and the four beside it):\n    if (square, beat + 1) in taken:\n        continue\n    if ...:            # somebody goes from there to here in this beat\n        continue\n    ...\n# when the goal is found, write the whole way into taken,\n# and remember that this machine stands on the goal from then on\n\n# machine without a job: which jobs can it do\n# and still have power for the way home?'],
    card: { name: 'Multi-robot planning with reservations', plain: 'Moving things that share a road must share their plans, not only their positions. Reserve squares in time, or make rules that forbid the bad meeting. And check the power for the way home before you say yes to a job.', work: 'Large warehouses run hundreds of robots on a grid this way: a table of reservations, a planner that searches in space and time, one-way lanes, and bays beside the road for everyone who stands still. Research calls it multi-agent path finding, and this version prioritised planning or cooperative A*. A deadlock between machines is the same thing as a deadlock between two programs: each holds what the other needs. Planning one after the other is fast, but it is not always the best plan for all, and without bays it can fail. Here every step takes exactly one beat. Real machines slip and come late, so real timetables are repaired all the time.', practise: 'Take a grid of 5 by 5 and four robots that must reach the opposite side. Write the reservation table, print the grid for each beat, and check with a second small program that no two robots ever meet or swap.', say: 'Your robots check that the next square is free before they step, and still the whole warehouse stops once a week. Explain why, and give two ways to prevent it. What does each of them cost?', twist: 'One machine stops for three beats because a wheel is dirty. Every reservation after that is wrong. Do you plan everything again, only the machines that meet it, or do you keep the order of the machines at each crossing and forget the times?' },
    found: ['Tobias sleeps for seven hours. When he comes down, all crates are gone, all ten machines are at home, and he wishes each of them a good morning by name.', 'The highest place in the walking yard is the arm of the crane. Tobias takes you up there before sunrise, because from there you can see the Far Light. He has watched it for years, and he is sure of one word, because the machines all turn round when it comes. The fourth word is WINDOW.'],
  },
];
