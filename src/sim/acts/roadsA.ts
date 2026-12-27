import { Halt, Host, List, Tuple, raise, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { VILLAGES, NAMES, shuffle, gap, int, py, W } from '../kit.ts';

/** Hands a cart or sheet over, and says so in its own words when it is late. */
const handOver = (r: Run, l: Letter) => { if (r.vm.now > l.due) r.blame(`${l.h.kind} ${l.h.at.id} was ${r.vm.now - l.due} ticks late`); r.deliver(l, l.road) };
/** Like r.held(), but calls a cart a cart and a sheet a sheet. */
const inHand = (r: Run, h: Val, what: string): Letter => { const l = r.byHost.get(h as Host); if (!l) return raise('TypeError', `send() needs a ${what}, not ${h === undefined ? 'nothing' : typeName(h)}`); if (l.state !== 'hand') raise('ValueError', `that ${what} has already gone`); return l };
const some = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Finds the hidden record behind something the player holds, or explains what was expected. */
const real = (r: Run, h: Val, call: string, what: string) => r.world.real.get(h) ?? raise('TypeError', `${call}() needs ${what}, not ${h === undefined ? 'nothing' : typeName(h)}`);

type Box = { h: Host; id: number; own: number; kids: Box[]; depth: number; total: number; opened: number; mark: number | null };
const crate = (r: Run, n: number, deep: number): Box[] => { // deep > 0: a chain of that many boxes with small ones beside it. Otherwise wide and shallow.
  const own = () => some(r, 1, 9), a: Box[] = [], add = (up: Box | null) => { const b: Box = { h: null as any, id: 0, own: own(), kids: [], depth: up ? up.depth + 1 : 0, total: 0, opened: 0, mark: null }; up?.kids.push(b); a.push(b); return b };
  let b = add(null); for (let i = 1; i < deep; i++) b = add(b); while (a.length < n) { const up = a[Math.floor(r.rnd() * a.length)]; if (deep ? up.depth < deep - 1 : up.depth < 3) add(up) }
  a.sort((x, y) => x.depth - y.depth); shuffle(a.map((_, i) => i + 1), r.rnd).forEach((id, i) => a[i].id = id);
  for (let i = a.length - 1; i >= 0; i--) { const x = a[i]; shuffle(x.kids, r.rnd); x.total = x.own + sum(x.kids.map(k => k.total)); x.h = new Host('box', { id: x.id, own: x.own }); r.world.real.set(x.h, x) }
  return a;
};

type Field = { h: Host; i: number; wall: boolean; d: number; home: boolean; near: Field[]; looks: number; dl: number; road: number; s: '' | 'warned' | 'wrong' | 'wet' };
type Flood = { w: number; f: Field[]; at: number };
const meadow = (r: Run, w: number, h: number, leaks: number, homes: number): Field[] => {
  for (; ;) {
    const f: Field[] = Array.from({ length: w * h }, (_, i) => ({ h: null as any, i, wall: r.rnd() < .24, d: -1, home: false, near: [], looks: 0, dl: 0, road: 0, s: '' }));
    for (const c of f) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const x = c.i % w + dx, y = Math.floor(c.i / w) + dy; if (!c.wall && x >= 0 && y >= 0 && x < w && y < h && !f[y * w + x].wall) c.near.push(f[y * w + x]) }
    const q = shuffle(f.filter(c => c.near.length > 1), r.rnd).slice(0, leaks); q.forEach(c => c.d = 0); for (const c of q) for (const o of c.near) if (o.d < 0) { o.d = c.d + 1; q.push(o) }
    const dry = shuffle(q.filter(c => c.d > 1), r.rnd); if (q.length < w * h * .6 || dry.length < homes) continue;
    dry.slice(0, homes).forEach((c, i) => { c.home = true; c.road = i % 40 }); for (const c of f) { c.h = new Host('field', { id: c.i, home: c.home }); r.world.real.set(c.h, c) } return f;
  }
};
/** Homes the water has reached by now, warned or not. */
const rise = (r: Run) => { const w = r.world; while (w.next < w.homes.length && w.homes[w.next].dl < r.vm.now) { const c: Field = w.homes[w.next++]; if (c.s) continue; c.s = 'wet'; r.late++; w.slip = `The water was at field ${c.i} before your warning`; r.blame(`the water reached the home on field ${c.i} before anyone was warned`); r.emit('flood', { road: c.road }) } if (r.left <= 0) throw new Halt('done') };

type Bridge = { id: number; needs: Bridge[]; after: Bridge[]; level: number; ring: number; time: number; left: number; s: '' | 'building' | 'done' | 'fell'; ferry: boolean }; // ring: which circle it is in, or -1. left: how many of its needs are still missing
/** Bridges in levels, where each one needs something from the level before. Then a few back links make circles. Each circle is simple and stands apart, so one ferry anywhere in it opens it. */
const river = (r: Run, n: number, levels: number, circles: number, time: number): Bridge[] => {
  for (; ;) {
    const by: Bridge[][] = Array.from({ length: levels }, () => []), ids = shuffle(Array.from({ length: n }, (_, i) => i), r.rnd), all: Bridge[] = [], pick = (a: Bridge[]) => a[Math.floor(r.rnd() * a.length)];
    for (let i = 0; i < n; i++) { const level = i < levels ? i : Math.floor(r.rnd() * levels), b: Bridge = { id: ids[i], needs: [], after: [], level, ring: -1, time: Math.round(time * (.5 + r.rnd())), left: 0, s: '', ferry: false }; by[level].push(b); all.push(b) }
    const link = (b: Bridge, x: Bridge) => { if (!b.needs.includes(x)) { b.needs.push(x); x.after.push(b) } };
    for (const b of all) if (b.level) { link(b, pick(by[b.level - 1])); for (let k = some(r, 0, 2); k > 0; k--) link(b, pick(by[Math.floor(r.rnd() * b.level)])) }
    const all4 = (from: Bridge, next: (b: Bridge) => Bridge[]) => { const got = new Set([from]); for (const b of got) for (const x of next(b)) got.add(x); return got };
    let made = 0; for (let k = 0; k < circles; k++) for (let tries = 0; tries < 200; tries++) {
      const top = pick(by[Math.min(levels - 1, Math.round(levels * (.22 + .5 * k / circles)) + some(r, 0, 2))]), way = [top]; while (way.length < some(r, 2, 5) && way[way.length - 1].needs.length) way.push(way[way.length - 1].needs[0]);
      const low = way[way.length - 1], down = all4(top, b => b.needs), up = all4(low, b => b.after), both = [...down].filter(b => up.has(b)); if (way.length < 2 || both.length !== way.length || both.some(b => b.ring >= 0) || sum(both.map(b => b.needs.filter(x => up.has(x) && down.has(x)).length)) !== way.length - 1) continue;
      link(low, top); way.forEach(b => b.ring = k); made++; break;
    }
    if (made < circles) continue; for (const b of all) { shuffle(b.needs, r.rnd); b.left = b.needs.length } return all.sort((x, y) => x.level - y.level);
  }
};
/** How long the work takes if the crews never wait for an order: always start what is ready, and open a circle only when everybody stands still. */
const calmly = (all: Bridge[], crews: number) => {
  const left = new Map(all.map(b => [b, b.left])), way = new Set<Bridge>(), ready = all.filter(b => !b.left), work: [number, Bridge][] = []; let now = 0, built = 0;
  const open = (b: Bridge) => { if (way.has(b)) return; way.add(b); for (const x of b.after) { left.set(x, left.get(x)! - 1); if (!left.get(x)) ready.push(x) } };
  while (built < all.length) { while (ready.length && work.length < crews) { const b = ready.shift()!; work.push([now + b.time, b]) } if (!work.length) { open(all.find(b => b.ring >= 0 && !way.has(b))!); continue } work.sort((a, b) => b[0] - a[0]); const [t, b] = work.pop()!; now = t; built++; open(b) } return now;
};
/** The part of the river that fits on the board, with a place for each bridge: all of it, or what stands close to one circle. */
const part = (all: Bridge[], ring: number): { b: Bridge; x: number; y: number }[] => {
  const got = new Set(all.length <= 54 ? all : all.filter(b => b.ring === ring)), mid = [...got][0].level, cols: Bridge[][] = []; if (all.length > 54) for (const b of got) for (const x of [...b.needs, ...b.after]) if (got.size < 40 && Math.abs(x.level - mid) < 5) got.add(x);
  for (const b of got) (cols[b.level] ??= []).push(b); const used = cols.filter(Boolean); return used.flatMap((c, i) => c.map((b, y) => ({ b, x: .03 + .94 * i / Math.max(1, used.length - 1), y: (y + 1 + (i % 2) * .3) / (c.length + 1.3) })));
};

type Road = { a: number; b: number; len: number; toll: number };
const price = (r: Run, e: Road) => { e.toll = Math.max(1, Math.round(e.len ** 1.5 * (1.5 + 3 * r.rnd()))) };
const cheapest = (w: any): number[] => { const d = w.names.map(() => Infinity), done = new Set<number>(); d[0] = 0; for (; ;) { let b = -1; for (let i = 0; i < d.length; i++) if (!done.has(i) && (b < 0 || d[i] < d[b])) b = i; if (b < 0) return d; done.add(b); for (const e of w.of[b] as Road[]) { const o = e.a === b ? e.b : e.a; d[o] = Math.min(d[o], d[b] + e.toll) } } };

export const roadsA: Night[] = [
  {
    id: 'box-in-box', place: 'yard',
    title: 'Box in box', job: 'Mark every box with its full weight', need: [1, .95, .95], sizes: ['6 carts, 10 boxes each', '24 carts, 40 boxes each', '40 carts, 250 boxes each'], par: 70480,
    brief: ['Hollin has started to send its carts packed in a strange way. On each cart is one box. In the box are more boxes, and in those boxes there are more again.', 'The road-menders need the full weight of every box, not only the outer one: its own weight, box.own, plus the full weight of everything inside it. Mark each box, then send the cart before cart.due.', 'The clerk at the pass has written on tonight\'s list: "All carts carry the same number of boxes. Some take longer. I do not know why."'], calls: [['is_open()', 'free', 'True while carts are still coming or waiting'], ['wait()', '1 tick', 'Sleep until a cart is at the gate'], ['take()', '2 ticks', 'Bring in the oldest cart: .box is the outer box, .boxes is how many there are in all, .due is a tick'], ['look_inside(box)', '4 ticks', 'Open a box and get a list of the boxes directly inside it'], ['mark(box, weight)', '2 ticks', 'Write the full weight on a box'], ['send(cart)', '10 ticks', 'Send a cart when all its boxes are marked']],
    start: `# Weighs a box by opening everything in it.
def weigh(box):
    total = box.own
    for inner in look_inside(box):
        total += weigh(inner)
    return total

def mark_all(box):
    mark(box, weigh(box))
    for inner in look_inside(box):
        mark_all(inner)

while is_open():
    wait()
    cart = take()
    mark_all(cart.box)
    send(cart)
`,
    setup(r, w) {
      Object.assign(r.world, { real: new Map(), carts: new Map(), cur: null, last: null }); let t = 0;
      for (let i = 0, k = [6, 24, 40][w]; i < k; i++) { const deep = i % 2 === 1, n = [10, 40, 250][w], a = crate(r, n, deep ? [4, some(r, 10, 16), some(r, 60, 76)][w] : 0), l = r.letter(t, t + [1500, 3500, 16000][w], i % 40, { box: a[0].h, boxes: n }); l.h.kind = 'cart'; r.world.carts.set(l, a); t += 1 + [300, 900, 7000][w] + gap(r, 200) } r.dawn = t + 60000;
    },
    api: r => ({
      take: () => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'there is no cart at the gate. Call wait() first'); l.state = 'hand'; r.world.cur = r.world.carts.get(l); return l.h },
      look_inside: (_v, [h]) => { const b: Box = real(r, h, 'look_inside', 'a box, such as cart.box'); r.spend(4); b.opened++; r.world.last = b; return new List(b.kids.map(k => k.h)) },
      mark: (_v, [h, x]) => { const b: Box = real(r, h, 'mark', 'a box and a weight'); const n = int(x, 'the weight'); r.spend(2); b.mark = n; r.world.last = b; if (n !== b.total) r.blame(`box ${b.id} was marked ${n}, but it weighs ${b.total} with everything inside it`); return null },
      send: (_v, [h]) => { const l = inHand(r, h, 'cart'), a: Box[] = r.world.carts.get(l), no = a.filter(b => b.mark === null), bad = a.filter(b => b.mark !== null && b.mark !== b.total); r.spend(10); if (!no.length && !bad.length) { handOver(r, l); return null } l.state = 'gone'; r.lost++; r.emit('lost', { road: l.road }); r.blame(no.length ? `cart ${h.at.id} left with ${no.length} boxes that had no mark` : `cart ${h.at.id} left with ${bad.length} wrong marks`); return null },
    }),
    view: r => {
      const a: Box[] = r.world.cur; if (!a) return []; const top = a.slice(0, 54), at = new Map(top.map((b, i) => [b, i])), deep = top[top.length - 1].depth || 1, lv: Box[][] = []; for (const b of a) (lv[b.depth] ??= []).push(b); const n: number[] = [], last: Box | null = r.world.last;
      const per = lv.map(l => Math.round(10 * sum(l.map(b => b.opened)) / l.length) / 10);
      return [
        { kind: 'graph', label: `The boxes on this cart${a.length > top.length ? ` (the outer ${top.length} of ${a.length})` : ''}`, nodes: top.map(b => { const k = n[b.depth] = (n[b.depth] ?? 0) + 1, m = Math.min(lv[b.depth].length, top.filter(x => x.depth === b.depth).length); return { x: .03 + .94 * b.depth / deep, y: k / (m + 1), name: b.mark === null ? '' : String(b.mark), s: b === last ? 2 : b.opened > 3 ? 3 : b.mark !== null ? 4 : b.opened ? 1 : 0 } }), edges: top.flatMap((b, i) => b.kids.filter(k => at.has(k)).map(k => ({ a: i, b: at.get(k)!, s: (k.opened > 3 ? 3 : k.opened ? 1 : 0) as 0 | 1 | 3 }))) },
        { kind: 'bars', label: 'How often a box was opened, from the outside to the deepest', v: per, max: Math.max(4, ...per), limit: 1, bad: per.flatMap((x, i) => x > 3 ? [i] : []), mark: last && a.includes(last) ? [last.depth] : [] },
      ];
    },
    hints: ['Watch the lower panel. On some carts the bars climb like stairs. The deepest box is opened once for every box around it.', 'When you weigh the outer box, your code already works out the weight of each box inside it. What happens to those numbers?', 'A box can be marked at the moment its own sum is finished, on the way back out. Then one walk through the boxes is enough.', 'def weigh(box):\n    total = box.own\n    for inner in look_inside(box):\n        total += weigh(inner)\n    # total is right at this point. What can you do before you return it?\n    return total'],
    card: { name: 'Tree recursion, answered on the way back up', plain: 'Each box asks its inner boxes first, adds their answers to its own weight, and hands one number up. This order is called post-order. Every box is opened once.', work: 'Folder sizes in du, cloud costs summed per team and per company, page layout in browsers, and the cost of each step in a database query plan.', practise: 'LeetCode 104 Maximum Depth of Binary Tree, 543 Diameter of Binary Tree, 124 Binary Tree Maximum Path Sum. Or write your own du for a real folder', say: 'Two carts had 250 boxes each. Why was one of them so much slower with the first program?', twist: 'After all marks are written, one small box gets heavier. Which marks are wrong now, and how many is that at most?' },
    found: ['The carts roll out in the dark, and nobody at the pass has to lift a box twice.', 'The last box, inside some sixty others, held one old letter. Under every word there is a small pencil dot, as if somebody had read it with a finger.'],
  },
  {
    id: 'high-water', place: 'river', storm: .5, words: ['Warned in time', 'Too late or wrong', 'Not warned yet'],
    title: 'High water', job: 'Warn every home before the water arrives', need: [1, .95, .95], sizes: ['3 floods, 2 leaks, 6 homes', '6 floods, 4 leaks, 24 homes', '10 floods, 8 leaks, 80 homes'], par: 103795,
    brief: ['It has rained for a week, and now the ground is leaking in many places at once. A flood report shows the leaks and the homes. When the report arrives you have flood.quiet ticks before the water moves. After that it spreads from every leak at the same time, one field further in each HOUR.', 'Water flows up, down, left and right, but not through stone. A leak is wet at hour 0, the fields beside it at hour 1, and so on. A home gets wet at the hour of the leak that reaches it first.', 'Warn every home with the right hour before the water is there. The homes near a leak have the least time. If the hour is wrong, nobody believes you.'], calls: [['is_open()', 'free', 'True while more floods are coming'], ['wait()', '1 tick', 'Sleep until there is news of a flood'], ['take()', '2 ticks', 'Read the oldest flood report. .leaks and .homes are lists of fields, .quiet is the ticks before the water moves'], ['around(field)', '3 ticks', 'A list of the fields next to this one that water can flow into. field.home is True if somebody lives there'], ['warn(field, hour)', '4 ticks', 'Tell the home on a field when the water comes. Only the first warning counts'], ['HOUR', 'free', 'How many ticks one hour lasts']],
    start: `from collections import deque

# For one home, looks around it until it meets a leak.
def hours_until_wet(home, leaks):
    seen = {home}
    queue = deque([(home, 0)])
    while queue:
        field, hours = queue.popleft()
        if field in leaks:
            return hours
        for other in around(field):
            if other not in seen:
                seen.add(other)
                queue.append((other, hours + 1))

while is_open():
    wait()
    flood = take()
    leaks = set(flood.leaks)
    for home in flood.homes:
        warn(home, hours_until_wet(home, leaks))
`,
    setup(r, w) {
      const [W0, H, leaks, homes, k, HOUR, head] = [[12, 8, 2, 6, 3, 700, 1500], [24, 16, 4, 24, 6, 1000, 3000], [40, 28, 8, 80, 10, 1200, 10000]][w]; Object.assign(r.world, { real: new Map(), floods: new Map(), homes: [], next: 0, cur: null, last: null, slip: '', HOUR, head }); let t = 0;
      for (let i = 0; i < k; i++) { const f = meadow(r, W0, H, leaks, homes), l = r.letter(t, 0, 0, { leaks: py(shuffle(f.filter(c => c.d === 0), r.rnd).map(c => c.h)), homes: py(shuffle(f.filter(c => c.home), r.rnd).map(c => c.h)), quiet: head }); delete l.h.at.due; l.h.kind = 'flood'; for (const c of f) c.dl = t + head + c.d * HOUR; r.world.homes.push(...f.filter(c => c.home)); r.world.floods.set(l, { w: W0, f, at: t }); t = Math.max(...f.filter(c => c.home).map(c => c.dl)) + 500 }
      r.world.homes.sort((a: Field, b: Field) => a.dl - b.dl); r.total = r.world.homes.length; r.dawn = t + 2000;
    },
    consts: r => ({ HOUR: r.world.HOUR }),
    api: r => ({
      is_open: vm => { if (r.tray.length || r.nextL < r.L.length) return true; const w = r.world, d = w.homes[w.homes.length - 1].dl + 1 - vm.now; if (d > 0) { r.waited += d; vm.sleep(d) } rise(r); return false },
      take: () => { r.spend(2); rise(r); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'there is no flood report. Call wait() first'); l.state = 'gone'; r.world.cur = r.world.floods.get(l); r.world.slip = ''; return l.h },
      around: (_v, [h]) => { const c: Field = real(r, h, 'around', 'a field, such as one of flood.leaks'); r.spend(3); c.looks++; r.world.last = c; rise(r); return new List(c.near.map(o => o.h)) },
      warn: (_v, [h, x]) => {
        const c: Field = real(r, h, 'warn', 'a field and an hour'); const n = int(x, 'the hour', 0, 9999); if (!c.home) raise('ValueError', `nobody lives on field ${c.i}. Check field.home first`); r.spend(4); rise(r); if (c.s) return null;
        if (n === c.d) { c.s = 'warned'; r.good++; r.emit('light', { road: c.road }) } else { c.s = 'wrong'; r.lost++; r.world.slip = `Field ${c.i} was told hour ${n}. It is wet at hour ${c.d}`; r.blame(`the home on field ${c.i} was told hour ${n}, but the water comes at hour ${c.d}`); r.emit('dark', { road: c.road }) } if (r.left <= 0) throw new Halt('done'); return null;
      },
    }),
    view: r => {
      const m: Flood = r.world.cur; if (!m) return []; const now = r.vm.now, last = r.world.last, one = m.f.filter(c => c.looks).length, all = sum(m.f.map(c => c.looks));
      return [
        { kind: 'grid', label: r.world.slip || 'Red is water, yellow is a home not warned yet', w: m.w, v: m.f.map(c => c.wall ? 5 : c.s === 'warned' ? 4 : c.d === 0 || c.d > 0 && now >= c.dl || c.s === 'wrong' ? 3 : c.home || c === last ? 2 : c.looks ? 1 : 0) },
        { kind: 'bars', label: 'Fields you looked around', v: [one, all - one], names: ['first time', 'again'], max: Math.max(m.f.length, all - one), limit: m.f.filter(c => c.d >= 0).length, bad: all > 2 * one ? [1] : [] },
      ];
    },
    hints: ['Look at the second bar. You keep looking around the same fields. Each home, or each leak, starts from nothing again.', 'The water does not start at one leak, finish, and then start at the next. What would your search look like if it moved the way the water moves?', 'One search can start from all the leaks together. Put every leak in the queue at hour 0. Then the first time you reach a field is also the earliest hour, so you can warn the home at once.', 'seen = set(flood.leaks)\nqueue = deque((leak, 0) for leak in flood.leaks)\nwhile queue:\n    field, hour = queue.popleft()\n    # is there a home here?\n    # which fields around it are new, and what is their hour?'],
    card: { name: 'Breadth-first search from many starts', plain: 'Put all the starting points in the queue first. The search then grows in rings, like water, and each place is reached once, at its shortest distance from the nearest start.', work: 'The distance from every address to its nearest warehouse in one pass, how many steps a failure needs to reach each service, and the spread of fire or light in games.', practise: 'LeetCode 994 Rotting Oranges, 542 01 Matrix, 1162 As Far from Land as Possible', say: 'Why does it go wrong if you take the newest field from the queue and not the oldest?', twist: 'Real ground is not all the same. Some fields are deep mud, and water needs three hours to cross them. Why is a plain queue no longer enough?' },
    found: ['By morning the water stands in the kitchens. Nobody is in them.', 'A note is nailed to your door: "Your hours were right. I checked four of them with a stick. Wren Tallow, roads, Hollin."'],
  },
  {
    id: 'bridge-order', place: 'river', words: ['Built', 'Fallen or too late', 'Not built yet'],
    title: 'Bridge order', job: 'Keep the crews building until every bridge stands', need: [1, .97, .97], sizes: ['12 bridges, 3 crews', '90 bridges, 8 crews, 2 circles', '1,200 bridges, 20 crews, 5 circles'], par: 36429,
    brief: ['Wren Tallow is rebuilding the bridges that the flood took. Many of them depend on others: the stone for one has to cross another first. Wren has the crews. You tell them where to go.', 'needs(bridge) lists the bridges that must be finished before this one. Send a crew with build(bridge), and call next_done() to hear which bridge is finished. A crew that is sent too early has no stone, and its bridge falls into the river. The river rises again before dawn. What is not finished by then is lost.', 'Some bridges wait for each other in a circle, so none of them can be the first. Wren has one ferry for each circle. ferry(bridge) carries the stone in place of that bridge: for everyone who needs it, it now counts as finished. The bridge itself must still be built later.'], calls: [['is_open()', 'free', 'True until every bridge stands or the river has risen'], ['BRIDGES', 'free', 'How many bridges there are, numbered from 0'], ['needs(bridge)', '3 ticks', 'A list of the bridges that must be finished before this one'], ['crews()', '1 tick', 'How many crews have nothing to do'], ['build(bridge)', '3 ticks', 'Send a free crew. They build alone while you go on working'], ['next_done()', '1 tick', 'Sleep until there is news of a finished bridge, and get its number. None if no crew is building'], ['ferry(bridge)', '10 ticks', 'Put a ferry in place of this bridge'], ['FERRIES', 'free', 'How many ferries there are, one for each circle']],
    start: `# After each finished bridge, walks along the river and asks every bridge again.
done = set()
started = set()
while is_open():
    for b in range(BRIDGES):
        if b not in started and all(n in done for n in needs(b)):
            if crews() == 0:
                done.add(next_done())
            build(b)
            started.add(b)
    done.add(next_done())
`,
    setup(r, w) {
      const [n, crews, levels, circles, time] = [[12, 3, 5, 0, 300], [90, 8, 10, 2, 600], [1200, 20, 30, 5, 700]][w], all = river(r, n, levels, circles, time);
      const end = Math.round([2.2, 1.25, 1.35][w] * calmly(all, crews) + n * [20, 20, 18][w]);
      r.total = n; r.dawn = end * 1.05 + 500; Object.assign(r.world, { all, by: new Map(all.map(b => [b.id, b])), crews, circles, end, work: [], news: [], ready: all.filter(b => !b.left).length, ferries: 0, quiet: 0, line: [], next: 0, spent: 0, parts: circles && n > 54 ? Array.from({ length: circles }, (_, k) => part(all, k)) : [part(all, 0)] });
    },
    consts: r => ({ BRIDGES: r.total, FERRIES: r.world.circles }),
    api: r => {
      const w = r.world, find = (x: Val, f: string): Bridge => w.by.get(int(x, `the bridge in ${f}()`, 0, r.total - 1));
      const open = (b: Bridge) => { for (const x of b.after) if (!--x.left && !x.s) w.ready++ };
      /** Finishes what is finished by now, in order, and ends the night when the river rises. */
      const tick = () => {
        const upto = (t: number) => { while (w.next <= t && w.next <= w.end) { w.line.push(w.work.length); w.next += w.end / 78 } };
        while (w.work.length && w.work[0][0] <= Math.min(r.vm.now, w.end)) { const [t, b] = w.work[0]; upto(t); w.work.shift(); b.s = 'done'; w.spent += b.time; w.news.push(b.id); r.good++; r.emit('link', { road: b.id % 40, n: (b.needs[0]?.id ?? 0) % 40 }); if (!b.ferry) open(b) } upto(r.vm.now);
        if (r.vm.now > w.end && r.left > 0) { r.blame(`the river rose at tick ${w.end} and ${r.left} bridges were not finished. On average ${(w.spent / w.end).toFixed(1)} of ${w.crews} crews were at work`); r.late += r.left; r.emit('flood', { road: 0 }) } if (r.left <= 0) throw new Halt('done');
      };
      return {
        is_open: () => { tick(); return true },
        needs: (_v, [x]) => { const b = find(x, 'needs'); r.spend(3); tick(); return new List(b.needs.map(n => n.id)) },
        crews: () => { r.spend(1); tick(); return w.crews - w.work.length },
        build: (_v, [x]) => {
          const b = find(x, 'build'); r.spend(3); tick(); if (b.s) raise('ValueError', b.s === 'fell' ? `bridge ${b.id} fell into the river` : b.s === 'done' ? `bridge ${b.id} is already finished` : `a crew is already building bridge ${b.id}`); if (w.work.length >= w.crews) raise('RuntimeError', `all ${w.crews} crews are building. Call next_done() first`);
          if (b.left) { const no = b.needs.find(n => n.s !== 'done' && !n.ferry)!; b.s = 'fell'; r.lost++; r.emit('lost', { road: b.id % 40 }); r.blame(`bridge ${b.id} fell into the river. It needs bridge ${no.id}, and that was not finished`); return null }
          w.ready--; w.quiet = 0; b.s = 'building'; const t = r.vm.now + b.time; let i = w.work.length; while (i && w.work[i - 1][0] > t) i--; w.work.splice(i, 0, [t, b]); return null;
        },
        next_done: vm => {
          r.spend(1); tick(); if (!w.news.length && w.work.length) { const d = Math.min(w.work[0][0], w.end + 1) - vm.now; r.waited += d; vm.sleep(d); tick() } if (w.news.length) return w.news.shift();
          if (r.left > 0 && ++w.quiet > 1) r.blame(`no crew was building and ${r.left} bridges were left. ${w.ready ? `${w.ready} of them had everything they need` : 'Each of them was waiting for another one'}`); return null;
        },
        ferry: (_v, [x]) => {
          const b = find(x, 'ferry'); if (b.s === 'done' || b.s === 'fell') raise('ValueError', `bridge ${b.id} ${b.s === 'done' ? 'is already finished' : 'fell into the river'}`); if (b.ferry) raise('ValueError', `there is already a ferry at bridge ${b.id}`); if (w.ferries >= w.circles) raise('RuntimeError', w.circles ? `there is no ferry left. Wren has ${w.circles}, one for each circle` : 'there are no ferries tonight, and no circles');
          r.spend(10); tick(); w.ferries++; w.quiet = 0; b.ferry = true; r.emit('fetch', { n: w.ferries }); if (b.ring < 0) r.blame(`the ferry at bridge ${b.id} opened no circle. That bridge was only waiting behind one`); open(b); return null;
        },
      };
    },
    view: r => {
      const w = r.world, stuck = !w.work.length && !w.ready && r.left > 0, rings = new Set<number>((w.all as Bridge[]).filter(b => b.ring >= 0 && b.s !== 'done').map(b => b.ring)), shut = (b: Bridge) => rings.has(b.ring); for (const b of w.all as Bridge[]) if (b.ferry) rings.delete(b.ring);
      const col = (b: Bridge) => b.s === 'done' ? 4 : b.s === 'building' ? 2 : b.s === 'fell' || stuck && shut(b) ? 3 : b.left ? 0 : 1, list = w.parts[Math.min(w.parts.length - 1, Math.min(...rings, w.circles))] as { b: Bridge; x: number; y: number }[], at = new Map(list.map((p, i) => [p.b, i])), idle = w.crews - w.work.length;
      const out: Panel[] = [{ kind: 'graph', label: stuck && rings.size ? 'Nobody can start: the red ones wait for each other' : list.length < w.all.length ? `Which bridge needs which, ${list.length} of ${w.all.length}` : 'Which bridge needs which, left to right', nodes: list.map(p => ({ x: p.x, y: p.y, name: p.b.ferry && p.b.s !== 'done' ? `${p.b.id} ferry` : String(p.b.id), s: col(p.b) as 0 })), edges: list.flatMap(p => p.b.needs.filter(n => at.has(n)).map(n => ({ a: at.get(n)!, b: at.get(p.b)!, s: (n.s === 'done' || n.ferry ? 4 : stuck && p.b.ring >= 0 && p.b.ring === n.ring && shut(n) ? 3 : 0) as 0 }))) }];
      if (list.length < w.all.length) out.push({ kind: 'grid', label: 'All bridges. Grey is ready, yellow is being built', w: r.total > 200 ? 40 : 18, v: w.all.map(col) });
      out.push({ kind: 'line', label: idle && w.ready > idle ? `Crews at work. Idle: ${idle}, bridges ready: ${w.ready}` : 'Crews at work', v: w.line.slice(), max: w.crews, limit: w.crews }); return out;
    },
    hints: ['Watch the line of crews at work. If it falls to zero and stays there, nobody can start, because some bridges wait for each other. If it is only low, the crews are waiting for you: your code is asking bridges that gave the same answer a moment ago.', 'When a bridge is finished, to which bridges does that news matter? And when nothing is ready, take any bridge that is left, walk to one it still waits for, and from there to the next. Can that walk ever end?', 'For each bridge keep a list of who waits for it, and a count of what it still needs. News of a finished bridge lowers the counts of those who wait for it. Zero means ready. When nothing is ready, the walk from hint 2 can not end, so it must come back to a bridge it has already passed. That bridge is in the circle, and the ferry belongs there.', 'def way_is_open(b):   # b is finished, or has a ferry\n    for other in waiting_for[b]:\n        count[other] -= 1\n        if count[other] == 0:\n            ready.append(other)\n\nwhile is_open():\n    # send crews to what is ready\n    b = next_done()\n    if b is None:\n        b = ...   # a bridge that is in a circle\n        ferry(b)\n    way_is_open(b)\n# a bridge with a ferry is built later too. What happens to the counts then?'],
    card: { name: 'Topological sort, and breaking a cycle', plain: 'Count what each thing still waits for. Start the ones at zero, and when one is finished, tell only those who waited for it. If things are left and none is at zero, there is a cycle among them.', work: 'Package installers, build tools like make, and CI pipelines order their work this way. Cycles are cut by hand there too: when two database tables point at each other, you create both first and add one of the foreign keys afterwards. Here every circle stands alone and one ferry opens it. Tangled cycles can need more than one cut.', practise: 'LeetCode 207 Course Schedule, 210 Course Schedule II, 802 Find Eventual Safe States, 2050 Parallel Courses III', say: 'Bridges are left and none of them is ready. How do you prove that there is a circle, and how do you find one bridge that is in it?', twist: 'Many bridges are ready and only one crew is free. Some bridges take much longer than others. Which one should go first?' },
    found: ['The last crew walks home over a bridge that was not there at midnight. Wren stands under it while they cross, to show that she trusts it.', '"I counted the list twice before I sent it. When it came back there was one bridge more. It needed only itself, and the ink was still wet. I left it out. W. Tallow"'],
  },
  {
    id: 'toll-roads', place: 'network', words: ['Cheapest way', 'Overpaid, late or lost', 'In the tray'],
    title: 'Toll roads', job: 'Send each letter the cheapest way', need: [1, .95, .95], sizes: ['8 villages, 20 letters', '25 villages, 150 letters', '60 villages, 700 letters'], par: 165445,
    brief: ['The roads are open again and each has a toll to pay for the repairs. The letters start at your office, and you choose their way. One long road is often far more expensive than five short ones.', 'send(letter, path) needs the list of villages the letter passes, from OFFICE to letter.to. It must be a cheapest way at the tolls of that moment, and it must leave before letter.due.', 'Now and then a new notice goes up on the gate and many tolls change. This only happens at the moment you take a letter.'], calls: [...W, ['OFFICE', 'free', 'The name of the place where every letter starts'], ['roads(village)', '4 ticks', 'A list of the roads that leave a village: .to and .toll'], ['notice()', '1 tick', 'The number of the toll notice on the gate. A new number means tolls have changed'], ['send(letter, path)', '20 ticks', 'path is a list of villages from OFFICE to letter.to']],
    start: `# Follows every road, and follows it again when it finds a cheaper way.
from collections import deque

def cheapest_path(goal):
    cost = {OFFICE: 0}
    came_from = {}
    unsure = deque([OFFICE])
    while unsure:
        here = unsure.popleft()
        for road in roads(here):
            price = cost[here] + road.toll
            if road.to not in cost or price < cost[road.to]:
                cost[road.to] = price
                came_from[road.to] = here
                unsure.append(road.to)
    path = [goal]
    while path[-1] != OFFICE:
        path.append(came_from[path[-1]])
    path.reverse()
    return path

while is_open():
    wait()
    letter = take()
    send(letter, cheapest_path(letter.to))
`,
    setup(r, w) {
      const [V, n, g, every] = [[8, 20, 700, 8], [25, 150, 2000, 30], [60, 700, 330, 60]][w], names = ['The office', ...shuffle(VILLAGES.concat(NAMES.slice(0, 40)), r.rnd).slice(0, V - 1)], es: Road[] = [];
      for (let i = 0; i < V; i++) for (let o = 1; o <= [4, 5, 12][w] && i + o < V; o++) if (o === 1 || r.rnd() < [.4, .3, .24][w] && es.length < 199 - V + i) { const e = { a: i, b: i + o, len: o, toll: 0 }; price(r, e); es.push(e) }
      Object.assign(r.world, { names, es, no: 1, of: names.map((_, i) => es.filter(e => e.a === i || e.b === i)), at: new Map(names.map((x, i) => [x, i])), y: names.map(() => .06 + .88 * r.rnd()), looks: names.map(() => 0), last: -1, path: [], right: [], paid: 0, cost: 0, over: false, g: every, taken: 0 }); r.world.best = cheapest(r.world);
      let t = 0; for (let i = 0; i < n; i++) { const to = 1 + Math.floor(r.rnd() * (V - 1)); r.letter(t, t + [8000, 6000, 16000][w], to % 40, { to: names[to] }); t += 1 + gap(r, g) } r.dawn = t + 40000;
    },
    consts: r => ({ OFFICE: r.world.names[0] }),
    api: r => {
      const w = r.world, place = (x: Val, f: string): number => typeof x !== 'string' ? raise('TypeError', `${f}() needs the name of a village, not ${typeName(x ?? null)}`) : w.at.get(x) ?? raise('ValueError', `there is no village called ${x.slice(0, 40)}`);
      return {
        take: () => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'the tray is empty. Call wait() first'); l.state = 'hand'; w.hand = l; if (++w.taken % w.g === 0) { for (const e of w.es) if (r.rnd() < .8) price(r, e); w.no++; w.best = cheapest(w); w.looks.fill(0) } return l.h },
        notice: () => { r.spend(1); return w.no },
        roads: (_v, [x]) => { const i = place(x, 'roads'); r.spend(4); w.looks[i]++; w.last = i; if (w.looks[i] > 2 && w.hand && r.vm.now > w.hand.due) r.blame(`letter ${w.hand.h.at.id} was late. By then you had read the roads of ${x} ${w.looks[i]} times`); r.emit('sign', { road: i % 40 }); return new List(w.of[i].map((e: Road) => new Host('road', { to: w.names[e.a === i ? e.b : e.a], toll: e.toll }))) },
        send: (_v, [h, p]) => {
          const l = r.held(h); if (!(p instanceof List || p instanceof Tuple)) raise('TypeError', `send() needs a letter and a path. A path is a list of village names, not ${typeName(p ?? null)}`); const a: number[] = p.a.map((x: Val) => place(x, 'send')); if (a[0] !== 0) raise('ValueError', 'a path must start with OFFICE'); r.spend(20);
          let paid = 0, gone = w.names[a[a.length - 1]] !== h.at.to ? `letter ${h.at.id} for ${h.at.to} was sent to ${w.names[a[a.length - 1]]}` : ''; for (let i = 1; i < a.length && !gone; i++) { const e = w.of[a[i - 1]].find((e: Road) => e.a === a[i] || e.b === a[i]); if (!e || a[i] === a[i - 1]) gone = `there is no road from ${w.names[a[i - 1]]} to ${w.names[a[i]]}`; else paid += e.toll }
          const best = w.best[w.at.get(h.at.to)]; w.path = a; w.paid = gone ? -1 : paid; w.cost = best; w.over = !!gone || paid > best; w.right = [w.at.get(h.at.to)]; while (w.over && w.right[0]) { const q = w.right[0], e = w.of[q].find((e: Road) => w.best[e.a === q ? e.b : e.a] + e.toll === w.best[q]); w.right.unshift(e.a === q ? e.b : e.a) } if (gone || paid > best) { l.state = 'gone'; if (gone) r.lost++; else r.late++; r.emit(gone ? 'lost' : 'send', { road: l.road, late: true }); r.blame(gone || `letter ${h.at.id} to ${h.at.to} paid ${paid}, but the cheapest way costs ${best}`) } else r.deliver(l, l.road); return null;
        },
      };
    },
    view: r => {
      const w = r.world, ways = (p: number[]) => new Set(p.slice(1).map((x, i) => Math.min(x, p[i]) + ',' + Math.max(x, p[i]))), on = ways(w.path), right = ways(w.over ? w.right : w.path), goal = w.path[w.path.length - 1], V = w.names.length, big = w.looks.flatMap((x: number, i: number) => x > 2 ? [i] : []);
      return [
        { kind: 'graph', label: w.over && w.right.length > 1 ? `${w.paid < 0 ? 'That letter was lost' : `You paid ${w.paid}`}. The blue way costs ${w.cost}` : 'The last letter you sent, and the roads it paid for', nodes: w.names.map((x: string, i: number) => ({ x: .02 + .96 * i / (V - 1), y: w.y[i], name: !i || i === goal || V < 12 ? x : '', s: i === w.last ? 2 : w.looks[i] > 2 ? 3 : w.looks[i] ? 1 : 0 })), edges: w.es.map((e: Road) => ({ a: e.a, b: e.b, w: e.toll, s: right.has(e.a + ',' + e.b) ? 4 : on.has(e.a + ',' + e.b) ? 3 : 0 })) },
        { kind: 'bars', label: 'How often you read the roads of each village since the last notice', v: w.looks.slice(), max: Math.max(4, ...w.looks), limit: 1, bad: big, mark: w.last < 0 ? [] : [w.last] },
      ];
    },
    hints: ['Look at the lower panel. The same village is opened again and again. Each time a cheaper way to it turns up, everything behind it has to be done again.', 'You are standing in several half-explored places. From which one could you never be surprised by a cheaper way later? And after all that work, is it only good for one letter?', 'Always go on from the village that is cheapest to reach so far. All other ways are already at least that expensive, so its price is final. One such search gives the way to every village, and stays true until the notice changes.', 'heap = [(0, OFFICE, None)]\nwhile heap:\n    cost, here, before = heappop(heap)\n    # is the price of here already final? then skip it\n    came_from[here] = before\n    for road in roads(here):\n        ...\n\n# and in the main loop: when do you need to search again?'],
    card: { name: 'Dijkstra\'s algorithm', plain: 'Always continue from the cheapest place reached so far. Its price can no longer drop, so each place is settled once. One run gives the cheapest way to everywhere.', work: 'Route planners in maps and games. Routers that use OSPF do this: each one keeps a map of the network, runs Dijkstra from itself, and runs it again when a link changes.', practise: 'LeetCode 743 Network Delay Time, 1631 Path With Minimum Effort, 787 Cheapest Flights Within K Stops', say: 'One road now pays you to use it. Why can you no longer trust the first price you settle?', twist: 'In the real world tolls can change while you are still searching. When must you read the number on the gate, before the search or after it?' },
    found: ['The toll-keepers have started to wave at your letters. They always have the right coins.', 'Wren sent the old toll book. One line in it has no name, only a road drawn to nowhere. Letters in: thousands, every night, for eleven years, and always the same ones. It stops in the week you arrived.'],
  },
];
