import { List, Native, PyErr, Tuple, VM, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { int, num, shuffle, Flt, Host } from '../kit.ts';

// One tick is one nanosecond in all nights of this file.
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Passes time without counting it as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const top = (a: number[], share: number) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * share))] : 0;
const cents = (x: number) => `${Math.floor(x / 100)}.${String(x % 100).padStart(2, '0')}`;

// ---- slips of paper: used by nothing-new and by the last night ----
const NEAR = 64, FAR = 100, STORE = 1500, HOLD = 16, QUIET = 20000;
/** What the time went on. The first number of a log entry is the moment it was finished. */
const SYSTEM = 0, DISTANT = 1, COLD = 2, BOARD = 3, WRITING = 4, ASLEEP = 5;
/** out: the order that the harbour is still reading on it. */
type Slip = { id: number; h: Host; home: boolean; out: Order | null };
/** end: 0 open, 1 good, 2 late, 3 spoilt, 4 wrong. */
type Order = { h: Host; id: number; at: number; cost: number; lines: number; keep: number; end: number; took: number; why: number[] };
const paper = () => ({ slips: [] as Slip[], by: new Map<Val, Slip>(), near: new Map<Slip, 1>(), free: [] as Slip[], loose: HOLD, trips: 0, last: 0, acts: [] as [number, number, number][] });
type Paper = ReturnType<typeof paper>;
const spend = (vm: VM, p: Paper, kind: number, n: number) => { vm.charge(n); p.acts.push([vm.now, n, kind]); if (p.acts.length > 3000) p.acts.splice(0, 1500) };
/** Where the time between two moments went, by kind. The last number is everything else. */
const spent = (p: Paper, from: number, to: number) => { const o = [0, 0, 0, 0, 0, 0, to - from]; for (let i = p.acts.length - 1; i >= 0 && p.acts[i][0] > from; i--) { const [e, n, k] = p.acts[i], d = Math.min(n, e - from); if (e <= to) { o[k] += d; o[6] -= d } } return o };
/** Writing on a slip: cheap if it is one of the last 64 that were touched. */
const touch = (r: Run, vm: VM, p: Paper, s: Slip) => {
  const hot = p.near.delete(s); p.near.set(s, 1); if (p.near.size > NEAR) p.near.delete(p.near.keys().next().value!); if (hot) vm.charge(1); else spend(vm, p, DISTANT, FAR);
  const o = s.out; if (o && !o.end) { o.end = 3; r.blame(`slip ${s.id} was written on again while the harbour was still reading order ${o.id} on it`) }
};
const slipOf = (p: Paper, x: Val, f: string): Slip => { const s = p.by.get(x) ?? raise('TypeError', x instanceof List ? `${f}() needs one slip, not a list of them. make() gives a list, so take one out of it` : `${f}() needs a slip from make(), not ${typeName(x ?? null)}`); if (s.home) raise('ValueError', `slip ${s.id} was dropped. It belongs to the system again`); return s };
const listOf = (x: Val, f: string): Val[] => x instanceof List || x instanceof Tuple ? x.a : x instanceof Host ? [x] : raise('TypeError', `${f}() needs a list of slips, not ${typeName(x ?? null)}`);
const make = (vm: VM, p: Paper, x: Val): Val => {
  const n = int(x ?? 1, 'the number of slips', 1, 5000); let c = 60 + 2 * n; if (n > p.loose) { c += STORE; p.trips++; p.loose = HOLD } else p.loose -= n; spend(vm, p, SYSTEM, c);
  return new List(Array.from({ length: n }, () => { let s = p.free.pop(); if (s) s.home = false; else { s = { id: p.slips.length, h: null as any, home: false, out: null }; s.h = new Host('slip', { id: s.id }); p.slips.push(s); p.by.set(s.h, s) } return s.h }));
};
const drop = (vm: VM, p: Paper, x: Val) => { const a = listOf(x, 'drop').map(y => slipOf(p, y, 'drop')); let c = 30 + a.length; for (const s of a) { if (s.home) raise('ValueError', `slip ${s.id} is in the list twice`); s.home = true; p.free.push(s) } p.loose += a.length; if (p.loose > HOLD * 2) { c += STORE; p.trips++; p.loose = HOLD } spend(vm, p, SYSTEM, c); return null };
/** The way out to the harbour: slow when nothing has gone this way for a while. */
const wayOut = (vm: VM, p: Paper) => { if (vm.now - p.last > QUIET) spend(vm, p, COLD, STORE); vm.charge(60); p.last = vm.now };
/** Slips in flight come back in the order in which the harbour has read them. */
const fly = <T>(q: [number, Slip, T][], t: number, s: Slip, o: T) => { let i = q.length; while (i && q[i - 1][0] > t) i--; q.splice(i, 0, [t, s, o]) };
const shelf = (p: Paper) => p.slips.slice(0, 480).map(s => s.out?.end === 3 ? 3 : p.near.has(s) ? 2 : s.home ? 0 : s.out ? 4 : 1);

// ---- the-slowest-one ----
/** One wire that is tested. svc: what the harbour needs for each message. halt: [from, length], when the harbour stands still. lat: what a ship on the plan really waited. */
type Wire = { svc: number[]; halt: number[][]; t0: number; lat: number[]; free: number; asks: number[]; asked: Quiz[]; busy: number };
type Quiz = { h: Host; wire: number; share: number; at: number; s: number; said: number; real: number };
const EACH = 1000, OVER = 40;
/** When the harbour can begin with something that comes at time t, counted from the first ping of the wire. */
const begin = (x: Wire, t: number) => { for (const [a, n] of x.halt) if (t >= a && t < a + n) return a + n; return t };

// ---- several cores and the memory they share: used by read-without-asking and by the last night ----
const MINE = 2, FETCH = 60, OWN = 90, ATOM = 18;
/** Every core is its own interpreter running the player's file. A call takes effect first and costs time after, and the core that is furthest behind goes next, so the order of all touches is exact. */
const cores = (r: Run, vm: VM, n: number, drive: string) => {
  const w = r.world; w.vms ??= [r.vm, ...Array.from({ length: n - 1 }, (_, i) => Object.assign(new VM(r.code, { ...r.vm.natives, CORE: i + 1 }, { lib: r.lib }, drive), { limit: r.dawn, rnd: r.rnd, heat: r.heat, out: r.out }))];
  if (vm !== r.vm) return; const T = vm.now;
  for (; ;) {
    let a: VM | null = null, second = Infinity; for (let i = 1; i < w.vms.length; i++) { const v: VM = w.vms[i]; if (v.done || v.now >= T) continue; if (!a || v.now < a.now) { second = a ? a.now : second; a = v } else if (v.now < second) second = v.now } if (!a) return;
    try { a.run(Math.min(T, Math.max(second, a.now + 1))) } catch (e) { if (e instanceof PyErr) a.done = true; throw e }
  }
};
const wrong = (r: Run, vm: VM, why: string) => { r.firstBad ??= { why, line: vm.blameLine(), at: vm.now } };
/** Shared memory in lines of 8 places. has: which cores hold a good copy of the line, as bits. */
const memory = (n: number) => ({ val: Array(n).fill(0) as Val[], tag: Array(n).fill(-1) as number[], when: Array(n).fill(-1e9) as number[], has: Array(Math.ceil(n / 8)).fill(0) as number[], moved: 0 });
type Memory = ReturnType<typeof memory>;
const place = (m: Memory, x: Val) => int(x, 'the place', 0, m.val.length - 1);
/** What a touch costs, and who holds the line afterwards. */
const reach = (m: Memory, core: number, p: number, write: boolean) => { const l = p >> 3, me = 1 << core, near = write ? m.has[l] === me : (m.has[l] & me) !== 0; m.has[l] = write ? me : m.has[l] | me; if (!near) m.moved++; return near ? MINE : write ? OWN : FETCH };
const plain = (x: Val | undefined, f: string): Val => x === undefined ? raise('TypeError', `${f}() needs a value`) : x === null || typeof x === 'number' || typeof x === 'boolean' ? x : raise('TypeError', `a place holds one whole number or None, not ${typeName(x)}`);

// ---- read-without-asking ----
type Sheet = { n: number; at: number; num: number[]; from: number; to: number };
const DESK = 'while _on():\n    if CORE == 0:\n        write(_note())\n        _done(None)\n    else:\n        _start()\n        _done(read())\n';

// ---- the-short-wire ----
/** rule: buy (limit - price) * each while the price is under the limit. from: when the note reached the desk. */
type Rule = { good: number; limit: number; each: number; at: number };
type Price = { h: Host; id: number; good: number; at: number; cents: number; buy: boolean; keep: number; s: number; cents2: number; count: number; took: number; why: number[]; line: number };
const BOTH = 'if CORE == 0:\n    wire()\nelse:\n    desk()\n    _rest()\n';

export const fastB: Night[] = [
  {
    id: 'nothing-new', title: 'Nothing new', job: 'Answer every order before a thousand nanoseconds have passed', need: [1, .98, .98], sizes: ['12 orders', '400 orders', '2,500 orders'], par: 179, place: 'network', words: ['In time', 'Late or spoilt', 'Still to come'],
    brief: ['The shop lies at the end of the shortest wire in Lowmere. Orders come in on it, and the harbour at the other end is impatient. An order counts only if your slip leaves within 1,000 nanoseconds after it came. In that time light travels about 300 metres. "I have measured it," says Piet Okker. "Twice."', 'For every order: read the price, write it on a slip as a whole number of cents, and send the slip. The harbour takes its time to read it, sometimes 50,000 ns. Then the slip comes back to you in a message of the kind \'back\'. Do not write on a slip while the harbour is still reading it. That spoils the order.', 'The evening has quiet hours, and it has bursts in which an order comes every 130 ns. Before the wire opens you have as much time as you like.'],
    calls: [
      ['is_open()', 'free', 'True while orders are still to come or to be read'],
      ['clock()', 'free', 'The nanosecond it is now'],
      ['HELD', 'free', 'The harbour never keeps more slips than this at once'],
      ['next_message(ns=None)', '5 ns and the wait', 'The next message, or None after ns nanoseconds without one. .kind is \'order\' (with .lines) or \'back\' (with .slip). The wire opens at your first call'],
      ['make(n=1)', '60 ns, and 2 a slip', 'Ask the system for a list of n new slips. It has a few at hand. If they are not enough, it walks to the store: 1,500 ns more'],
      ['drop(slips)', '30 ns, and 1 a slip', 'Give a list of slips back to the system. If it has too many at hand, it walks to the store: 1,500 ns more'],
      ['read_price(message, slips)', '10 ns, and the slips', 'Works out the price of an order on message.lines slips. Returns it as text, such as \'3.25\'. After that the slips are free again'],
      ['send(slip, message, cents)', '60 ns, and the slip', 'Write the price on a slip, as a whole number of cents, and send it. 1,500 ns more if nothing has gone this way for 20,000 ns'],
      ['practise(slip)', '60 ns, and the slip', 'Does all that send() does, but the slip stays here'],
      ['a slip', 'part of the calls above', 'Writing on one of the last 64 slips you touched costs 1 ns. Any other slip is far away and costs 100 ns'],
    ],
    start: `# Take what you need, and give it back when it is done.
while is_open():
    m = next_message()
    if m.kind == 'order':
        paper = make(m.lines)
        price = read_price(m, paper)
        drop(paper)
        slip = make(1)[0]
        send(slip, m, int(float(price) * 100))
    else:
        drop([m.slip])      # the harbour has read it
`,
    setup(r, w) {
      const n = [12, 400, 2500][w], o: Order[] = [], HELD = 400; let t = 500;
      const add = (keep: number) => { const cost = w ? 101 + Math.floor(r.rnd() * 2900) : 25 * (5 + Math.floor(r.rnd() * 90)); const lines = 1 + Math.floor(r.rnd() * 6), id = o.length + 1; o.push({ h: new Host('order', { kind: 'order', id, lines }), id, at: Math.round(t), cost, lines, keep: Math.round(keep), end: 0, took: 0, why: [] }) };
      if (!w) for (let i = 0; i < n; i++) { add(1500 + r.rnd() * 1500); t += 3000 + r.rnd() * 4000 }
      else for (let k = 0; o.length < n; k++) {
        const kind = k % 5; // quiet with a few single orders, a burst, quiet, a slow harbour, a burst
        if (kind === 0 || kind === 2) for (let i = 0; i < 4 * w; i++) { t += 26000 + r.rnd() * 24000; for (let j = 0; j < 1 + r.rnd() * 2; j++) { add(3000 + r.rnd() * 4000); t += 300 + r.rnd() * 500 } }
        else if (kind === 3) { const len = [0, 60, 330][w], slow = 50000; for (let i = 0; i < len; i++) { add(slow * (.7 + .3 * r.rnd())); t += 260 * (.8 + r.rnd() * .4) } t += slow + 18000 }
        else for (let i = 0; i < [0, 75, 115][w]; i++) { add(2000 + r.rnd() * 5000); t += (i < 35 ? 240 : 132) * (.8 + r.rnd() * .4) }
        t += 5000;
      }
      o.length = n; r.total = n; r.dawn = Math.round(t * 1.5 + 400000);
      r.world = { ...paper(), HELD, orders: o, next: 0, t0: -1, back: [] as [number, Slip, Order][], open: new Set<Order>(), orders2: new Map(o.map(x => [x.h, x])), took: [] as number[], tail: [] as Order[], worst: null as Order | null };
    },
    consts: r => ({ HELD: r.world.HELD }),
    api: r => {
      const w = () => r.world, LIMIT = 1000;
      const settle = (o: Order, end: number, why = '') => { if (o.end === 1 || o.end === 2 || o.end === 4) return; const bad = o.end === 3 || end > 1; if (o.end !== 3) o.end = end; w().open.delete(o); const road = o.id % 40; if (!bad) { r.good++; r.emit('send', { road, late: false }) } else if (end === 2) { r.late++; r.blame(why); r.emit('send', { road, late: true }) } else { r.lost++; if (why) r.blame(why); r.emit('lost', { road }) } };
      const late = (o: Order) => { w().worst = o; const k = [0, 1, 2].reduce((a, i) => o.why[i] > o.why[a] ? i : a, 0); return `order ${o.id} left ${o.took.toLocaleString('en')} ns after it came. ${o.why[k] < 200 ? 'Too much work for each order' : `${o.why[k].toLocaleString('en')} ns of that: ${['the system fetched or put away slips', 'slips that were far away', 'the way out was cold'][k]}`}` };
      /** The harbour has read everything up to now. Orders nobody answered are late for good. */
      const look = () => { const s = w(); for (const o of s.open) if (r.vm.now - s.t0 - o.at > LIMIT * 200) { o.took = r.vm.now - s.t0 - o.at; settle(o, 2, `order ${o.id} never got an answer`) } else break };
      const order = (h: Val, f: string): Order => w().orders2.get(h) ?? raise('TypeError', `${f}() needs a message of the kind 'order', not ${typeName(h ?? null)}`);
      return {
        clock: () => r.vm.now,
        next_message: (vm, [x]) => {
          const s = w(), d = x == null ? 1e9 : num(x, 'the time to wait'); if (d < 0) raise('ValueError', 'next_message() cannot wait less than 0 ns'); if (s.t0 < 0) s.t0 = vm.now; r.spend(5); look();
          const o: Order | undefined = s.orders[s.next], b = s.back[0], at = Math.min(o ? o.at + s.t0 : Infinity, b ? b[0] : Infinity), end = vm.now + Math.min(d, r.dawn);
          if (at > end) { rest(r, Math.min(end, r.dawn + 1)); return null } rest(r, at);
          if (b && b[0] === at) { s.back.shift(); const [, sl, q] = b; if (sl.out === q) sl.out = null; settle(q, q.end === 3 ? 3 : 1); return new Host('back', { kind: 'back', slip: sl.h }) }
          s.next++; s.open.add(o); r.emit('sign', { road: o!.id % 40 }); return o!.h;
        },
        make: (vm, [x]) => make(vm, w(), x),
        drop: (vm, [x]) => drop(vm, w(), x),
        read_price: (vm, [m, x]) => { const o = order(m, 'read_price'), a = listOf(x, 'read_price'); if (a.length < o.lines) raise('ValueError', `this order needs ${o.lines} slip${o.lines === 1 ? '' : 's'} to work on, and you gave ${a.length}`); r.spend(10); for (let i = 0; i < o.lines; i++) touch(r, vm, w(), slipOf(w(), a[i], 'read_price')); return cents(o.cost) },
        send: (vm, [x, m, c]) => {
          const s = w(), o = order(m, 'send'), sl = slipOf(s, x, 'send'), v = int(c, 'the price', 0); if (o.took) raise('ValueError', `order ${o.id} was already sent`); touch(r, vm, s, sl); wayOut(vm, s); if (o.end) return null;
          o.took = vm.now - s.t0 - o.at; s.took.push(o.took); keep(s.tail, o, 40); sl.out = o; fly(s.back, vm.now + o.keep, sl, o);
          if (v !== o.cost) settle(o, 4, `order ${o.id} asked for ${cents(o.cost)}, which is ${o.cost} cents. Your slip said ${v}`); else if (o.took > LIMIT) { o.why = spent(s, vm.now - o.took, vm.now); settle(o, 2, late(o)) } return null;
        },
        practise: (vm, [x]) => { const sl = slipOf(w(), x, 'practise'); touch(r, vm, w(), sl); wayOut(vm, w()); return null },
      };
    },
    score: r => top(r.world.took, .99), unit: 'ns for the slowest 1 in 100',
    view: r => {
      const s = r.world, t: Order[] = s.tail, o: Order | null = s.worst;
      return [
        { kind: 'grid', label: `Your ${s.slips.length} slips. Bright: near, cheap to write on. Done: with the harbour. Red: spoilt there`, w: 40, v: shelf(s) },
        { kind: 'bars', label: 'Nanoseconds for the last orders. The line is 1,000. Red: late, wrong or spoilt', v: t.map(x => Math.min(3000, x.took)), max: 3000, limit: 1000, bad: t.flatMap((x, i) => x.end > 1 ? [i] : []) },
        { kind: 'bars', label: o ? `Where the ${o.took} ns of late order ${o.id} went. ${s.trips} walks to the store so far` : `No order was late yet. ${s.trips} walks to the store so far`, v: o ? [o.why[SYSTEM], o.why[DISTANT], o.why[COLD], o.why[6]] : [0, 0, 0, 0], names: ['system', 'far slips', 'cold way', 'the rest'] },
      ];
    },
    hints: ['Look at the lowest panel. It says where the time of a late order went. Two orders of the same size can take 200 ns and 1,700 ns. What did you ask for in the slow one that you did not ask for in the fast one?', 'The wire opens when you call next_message() for the first time. What could you already have in your hands at that moment? And when a slip comes back, does it have to go back to the system?', 'Make all slips before the wire opens and keep them yourself. If orders are still late in the bursts, look at the bright boxes: which of your free slips is near, the one that came back just now or the one that has waited longest? If the first order after a quiet hour is late, the way out was cold. If a price is wrong by one cent, print int(float(\'1.15\') * 100).', 'paper = make(6)          # for read_price, used again and again\nfree = make(HELD)\nwhile is_open():\n    m = next_message(5000)\n    if m is None:\n        ...              # a quiet moment. What cools down now?\n    elif m.kind == \'order\':\n        text = read_price(m, paper)\n        cents = ...      # no fractions on the way\n        send(..., m, cents)   # which end of free?\n    else:\n        ...              # m.slip is yours again'],
    card: { name: 'Object pool, arena, fixed-point prices and warm-up', plain: 'On the path that must be fast, ask the system for nothing. Make everything before the start, use it again, take the piece you used last because it is still near, and keep the path itself warm.', work: 'In C++ the calls that walk to the store are new and delete, or a vector that grows. Usually they take some 20 ns, and now and then microseconds. A pool is a list of free objects, last in, first out. An arena is one block for many small things that die together, like your scratch paper: std::pmr::monotonic_buffer_resource. Prices are whole numbers of the smallest step, never double. Before the opening, programs touch all their memory, so that the system really hands it out (mlockall, MAP_POPULATE), and in quiet moments they send practice orders that are stopped just before the network card. A real first-level cache holds 500 to 800 lines, not 64, and an object is often more than one line.', practise: 'In C++, replace the global operator new by one that counts its calls. Run your loop for a million messages after a warm-up, and get the counter to stay at 0. On Linux, "perf stat -e page-faults" should stay flat too.', say: 'Your pool is empty in the middle of a burst. What are your three choices, and which one would you take in a trading system?', twist: 'A slip goes back to the pool while somebody still holds it. In C++ nothing complains. How would you find that bug in a test?' },
    found: ['At closing time Piet counts the slips. 400 went out and 400 are here. He counts them again.', 'In the lowest drawer lies the paper of all the years before, thousands of slips, each used once. On the last one somebody has added up what the walking had cost. It is a number of days.'],
  },
  {
    id: 'the-slowest-one', title: 'The slowest one', job: 'Say what the unlucky ships really feel', need: [1, .95, .95], sizes: ['1 wire, 400 pings', '2 wires, 3,000 pings each', '4 wires, 6,000 pings each'], par: 19, place: 'network', words: ['Right', 'Wrong or late', 'Still to ask'],
    brief: ['"On average our wire needs 500 nanoseconds," says Piet. "And every night a captain stands in my door and shouts. So either the captains lie, or the average does." The ships send one message every GAP ns. They do not wait for the answer to the last one before they send the next.', 'Test each wire. While testing(wire) is True, send pings and find out what the ships would feel. Now and then asked() gives you a question with a share, such as 0.99. Answer with the number of ns that this share of all messages so far does not pass. For 0.5 that is the time in the middle. For 0.999 it is what one ship in a thousand feels. 15 percent too much or too little is still right.', 'The wires are not all the same. And you do not sit alone here: there are DESKS desks, and people walk past some of them.'],
    calls: [
      ['WIRES', 'free', 'How many wires there are, numbered from 0'],
      ['GAP', 'free', 'The time between two messages of the ships: 1,000 ns'],
      ['DESKS', 'free', 'How many desks there are, numbered from 0. You begin at desk 0'],
      ['clock()', '20 ns', 'The nanosecond it is now'],
      ['testing(wire)', '5 ns', 'True until the test of this wire is over. The test begins when you call this for the first time'],
      ['ping(wire)', 'the wait', 'Send one message and wait until it comes back'],
      ['asked()', '5 ns', 'A question from Piet, or None. It has .share, such as 0.99'],
      ['tell(question, ns)', '20 ns', 'Your answer. He waits 20,000 ns for it'],
      ['nap(ns)', 'the wait', 'Let the desk sleep. It wakes up 2,000 to 8,000 ns later than you say'],
      ['watch(until)', 'the wait', 'Look at the clock without a pause until this moment. Returns the longest time in which you could not look'],
      ['sit(desk)', '2,000 ns', 'Go to another desk. At some desks people keep interrupting you'],
    ],
    start: `# Ping, write down how long it took, rest a little.
for wire in range(WIRES):
    times = []
    while testing(wire):
        start = clock()
        ping(wire)
        times.append(clock() - start)
        q = asked()
        if q:
            times.sort()
            tell(q, times[int(len(times) * q.share)])
        nap(400)
`,
    setup(r, w) {
      const W = [1, 2, 4][w], N = [400, 3000, 6000][w], D = [2, 4, 8][w], per = [6, 12, 15][w], wires: Wire[] = [];
      for (let i = 0; i < W; i++) {
        const svc = Array.from({ length: N + 50 }, () => 360 + Math.floor(r.rnd() * 200) + (r.rnd() < .03 ? Math.floor(r.rnd() * 350) : 0)), calm = !w || i === (w === 1 ? 0 : 2);
        const halt = calm ? [] : Array.from({ length: w }, (_, k) => [Math.floor(N * EACH * (.08 + .42 * k + r.rnd() * .1)), 60000 + Math.floor(r.rnd() * 70000)]);
        const x: Wire = { svc, halt, t0: -1, lat: [], free: 0, asks: [], asked: [], busy: 0 };
        for (let k = 0; k < N; k++) { const b = begin(x, Math.max(k * EACH, x.free)); x.free = b + svc[k] + OVER; x.lat.push(x.free - k * EACH) }
        const shares = w ? [.5, .9, .99, .999] : [.5, .9], first = calm ? .2 : .32; let t = 0;
        for (let q = 0; q < per; q++) { t = N * EACH * (first + (.97 - first) * (q + r.rnd() * .7) / per); for (const [a, n] of halt) if (t > a - 3000 && t < a + n * 3) t = a + n * 3 + q * 100; const share = shares[(q + i) % shares.length]; x.asked.push({ h: new Host('question', { share: new Flt(share) }), wire: i, share, at: Math.round(t), s: 0, said: 0, real: 0 }) }
        x.asked.sort((a, b) => a.at - b.at); wires.push(x);
      }
      const loud = Array.from({ length: D }, (_, i) => w > 0 && i === 0 || w > 0 && r.rnd() < .8); if (w) loud[1 + Math.floor(r.rnd() * (D - 1))] = false;
      r.total = W * per; r.dawn = W * N * EACH * 1.6 + 3e6; r.world = { W, N, D, wires, loud, desk: 0, next: 30000, cut: 0, on: 0, quiz: wires.flatMap(x => x.asked), by: new Map(wires.flatMap(x => x.asked.map(q => [q.h, q]))), last: null as Quiz | null, tail: [] as Quiz[], off: 0, away: 0, mark: 0, own: 0 };
    },
    consts: r => ({ WIRES: r.world.W, GAP: EACH, DESKS: r.world.D }),
    api: r => {
      const w = () => r.world;
      const settle = (q: Quiz, s: number, why: string) => { q.s = s; w().last = q; keep(w().tail, q, 24); const road = w().quiz.indexOf(q) % 40; if (s === 1) { r.good++; r.emit('send', { road, late: false }) } else { if (s === 2) r.late++; else r.lost++; r.blame(why); r.emit('lost', { road }) } };
      /** People interrupt you at a loud desk. The time is gone, whatever you were doing. Returns the longest gap. */
      const jolt = () => { const s = w(); let big = 0; while (s.next <= r.vm.now) { const n = 4000 + Math.floor(r.rnd() * 9000), end = s.next + n; if (s.loud[s.desk]) { s.cut++; if (end > r.vm.now) { big = Math.max(big, n); s.away += end - r.vm.now; r.vm.sleep(end - r.vm.now) } else big = Math.max(big, n) } s.next = end + 15000 + Math.floor(r.rnd() * 40000) } return big };
      /** Ticks the player's own code has used so far: not waiting, not interrupted. */
      const mine = () => r.vm.now - r.waited - w().away, hint = () => { const n = Math.max(w().own, mine() - w().mark); return n > EACH ? `. Between two pings your own work once took ${n.toLocaleString('en')} ns` : '' };
      const over = () => { const s = w(); for (const x of s.wires as Wire[]) if (x.t0 >= 0) for (const q of x.asked) if (!q.s && r.vm.now > x.t0 + q.at + 20000) settle(q, 2, `Piet asked about ${share(q)} and waited 20,000 ns for the answer${hint()}`); jolt() };
      const share = (q: Quiz) => `${q.share * 1000} of 1,000`, wire = (x: Val): Wire => w().wires[int(x, 'the wire', 0, w().W - 1)];
      return {
        clock: () => { r.spend(20); over(); return r.vm.now },
        testing: (_v, [x]) => { const a = wire(x), s = w(); r.spend(5); over(); if (a.t0 < 0) { a.t0 = r.vm.now; s.on = s.wires.indexOf(a); s.mark = mine(); s.own = 0 } const on = r.vm.now < a.t0 + s.N * EACH; if (!on) for (const q of a.asked) if (!q.s) settle(q, 2, 'the test was over, and one of the questions had no answer'); return on },
        ping: (_v, [x]) => { const a = wire(x); if (a.t0 < 0) raise('ValueError', 'the test of this wire has not begun. Call testing(wire) first'); over(); w().own = Math.max(w().own, mine() - w().mark); const now = r.vm.now - a.t0, from = begin(a, Math.max(now, a.busy)), end = from + a.svc[a.asks.length % a.svc.length] + OVER - 25; a.asks.push(now); a.busy = end; const still = from > now + 1000; if (still) r.emit('dark', { road: w().on }); rest(r, a.t0 + end); if (still) r.emit('light', { road: w().on }); else if (a.asks.length % 40 === 0) r.emit('link', { road: 0, n: 1 + a.asks.length / 40 % 39 }); over(); w().mark = mine(); return null },
        asked: () => { r.spend(5); over(); for (const x of w().wires as Wire[]) if (x.t0 >= 0) for (const q of x.asked) if (!q.s && x.t0 + q.at <= r.vm.now) return q.h; return null },
        tell: (_v, [h, y]) => {
          const q: Quiz = w().by.get(h) ?? raise('TypeError', `tell() needs a question from asked(), not ${typeName(h ?? null)}`), v = num(y, 'the answer'); r.spend(20); over(); if (q.s) return null; const x: Wire = w().wires[q.wire], t = r.vm.now - x.t0;
          const seen: number[] = []; for (let k = 0; k < x.lat.length && k * EACH + x.lat[k] <= t; k++) seen.push(x.lat[k]); seen.sort((a, b) => a - b); const n = seen.length, tol = w().W > 1 ? .15 : .3, eps = Math.max(3, n * (1 - q.share) * .3), at = (i: number) => seen[Math.max(0, Math.min(n - 1, Math.round(i)))], i = n * q.share;
          q.said = Math.round(v); q.real = at(i); w().off += Math.min(1, Math.abs(v - q.real) / q.real); settle(q, v >= at(i - eps) * (1 - tol) && v <= at(i + eps) * (1 + tol) ? 1 : 3, `of 1,000 ships, ${q.share * 1000} wait ${q.real.toLocaleString('en')} ns or less. You said ${q.said.toLocaleString('en')}${hint()}`); return null;
        },
        nap: (_v, [x]) => { const d = num(x, 'the time to sleep'); if (d <= 0) { r.spend(1); return null } rest(r, r.vm.now + Math.min(d, 1e8) + 2000 + r.rnd() * 6000); over(); return null },
        watch: (_v, [x]) => { const t = Math.min(num(x, 'the moment'), r.dawn + 1); let big = 20; r.spend(1); while (r.vm.now < t) { const to = Math.min(t, w().next); if (to > r.vm.now) rest(r, to); big = Math.max(big, jolt()) } over(); return big },
        sit: (_v, [x]) => { const d = int(x, 'the desk', 0, w().D - 1); r.spend(2000); over(); w().desk = d; return null },
      };
    },
    score: r => Math.round(1000 * r.world.off / r.total), unit: 'parts in 1,000 away from the truth, on average',
    view: r => {
      const s = r.world, x: Wire = s.wires[s.on], now = x.t0 < 0 ? 0 : Math.max(0, r.vm.now - x.t0), plan = Math.min(s.N, Math.floor(now / EACH)), from = Math.max(0, plan - 240), slot = new Set(x.asks.slice(-400).map(t => Math.floor(t / EACH))), q: Quiz | null = s.last;
      const v = Array.from({ length: plan - from }, (_, i) => slot.has(from + i) ? 4 : from + i < x.asks.length ? 1 : 3), t = s.tail as Quiz[], lat = x.lat.slice(Math.max(0, plan - 1400), plan), line: number[] = []; for (let i = 0; i < lat.length; i += 20) line.push(Math.max(...lat.slice(i, i + 20)));
      return [
        { kind: 'grid', label: `The ships sent ${plan}, you sent ${x.asks.length}. Dim: you were late. Red: you never sent it`, w: 60, v },
        { kind: 'line', label: `What the ships really waited on wire ${s.on}, in ns. You were interrupted ${s.cut} times`, v: line },
        { kind: 'bars', label: q ? `Your answers in percent of the truth. Last: you said ${q.said}, the ships felt ${q.real}` : 'Your answers in percent of the truth. Piet has not asked yet', v: t.map(y => y.real ? Math.min(300, Math.round(100 * y.said / y.real)) : 0), names: t.map(y => +(y.share * 100).toFixed(1) + '%'), max: 300, limit: 100, bad: t.flatMap((y, i) => y.s > 1 ? [i] : []) },
      ];
    },
    hints: ['Your numbers near 0.5 may be right while those near 0.999 are far too small. Look at the upper panel: every box is a message that the ships sent. What did the ships do in the red part, and what did you do?', 'Say the harbour stands still for 100,000 ns. You have one ping on the way, and it is slow. One bad number. How many ships sent a message in that time, and how long did each of them wait?', 'Make a plan: ping number n belongs to the moment start + n * GAP. If you are late, do not skip it, send it at once. And count its time from the planned moment, not from the moment when you got round to it. Now everything that holds you up is in your numbers as well: a desk that wakes up late, people who interrupt you (watch() tells you how long), and your own sorting. So how can you find a share without sorting a list of thousands?', '# How many pings took how long? Boxes that grow with the time:\n# box number int(math.log2(took) * 20) is never more than 4% wrong\nboxes = [0] * 500\nplanned = clock()\nwhile testing(wire):\n    watch(planned)           # not nap()\n    ping(wire)\n    took = clock() - ...     # since when?\n    boxes[...] += 1\n    planned += GAP\n    q = asked()\n    if q:\n        ...   # walk through the boxes until q.share of all pings is behind you\n# And before all this: which desk is quiet?'],
    card: { name: 'Tail latency, histograms and coordinated omission', plain: 'The average hides the slow ones, and a tester that waits politely hides them too. Send on a fixed plan, count from the planned moment, and keep counts in boxes instead of a list.', work: 'The name coordinated omission comes from Gil Tene: a load test that waits for each answer stops asking exactly when the system is slow. The tool wrk2 and his HdrHistogram were made against it, and many well-known load tools still get it wrong by default. The histogram can also fill in the messages that a polite tester never sent, but it misses those that waited in line after the stop, so a plan is better. Boxes that grow with the value are also what Prometheus and OpenTelemetry use for their exponential histograms. A quiet desk is a processor core kept free with isolcpus and nohz_full, and a program pinned to it with taskset or pthread_setaffinity_np. Core 0 often gets the interrupts. A sleeping thread needs microseconds to wake up, so fast programs look without a pause (busy polling) and pay for it with a whole core. Tonight everything that slowed you down looked like the harbour. On a real system you test the tester first.', practise: 'On Linux run "cyclictest -m -p 80 -i 200 -D 30s" on a quiet machine, then again while you compile something, and compare the largest numbers. Then write the box histogram in the language you use at work, and check it against a sorted list.', say: 'Ten servers each report their own 99th percentile. Why can you not take the average of the ten, and what should they send you instead?', twist: 'A page asks 100 services at once and waits for the last one. Each of them is slow once in 100 calls. How often is the page slow?' },
    found: ['You put the real number on the door. Piet looks at it for a long time. "So they did not lie," he says. The next captain reads it, nods, and does not shout.', 'At desk 0 the floor is worn. Everybody who comes in stops there to ask where somebody else is.'],
  },
  {
    id: 'read-without-asking', title: 'Read without asking', job: 'Hang up new prices while everybody is reading', need: [1, .99, .99], sizes: ['1 reader, 10 notes', '3 readers, 250 notes', '5 readers, 900 notes'], par: 80, place: 'network', words: ['In time and whole', 'Late or wrong', 'Still to come'],
    brief: ['On the wall hangs a board that all cores of the machine share. Core 0 hangs up a new note with 8 numbers: four prices and four counts that belong together. All the other cores read it, all the time. Half of an old note and half of a new one is a price that never existed. Somebody would buy at it.', 'You write both sides. write(numbers) runs on core 0 and puts a note on the board, wherever you like. read() runs on the other cores and returns the 8 numbers of one note. It must be a note that was the newest at some moment while you were reading. Each call has 4,000 ns.', 'The cores run at the same time, and each has its own copy of your variables. Only the board is shared. And now and then the system takes a core away from a reader for 8,000 ns or more, between any two touches. This time is not counted for that reader. What the others lose by it is counted. Core 0 is never taken away.'],
    calls: [
      ['write(numbers)', 'you write this', 'Only core 0 runs this. numbers holds the 8 numbers of a new note. When you return, every read that begins later must see this note or a newer one'],
      ['read()', 'you write this', 'All other cores run this. Return the 8 numbers of one note, in order, as a list or a tuple'],
      ['CORE', 'free', 'The number of the core that runs this copy of your program'],
      ['PLACES', 'free', 'How many places the board has, numbered from 0. Every place holds one whole number, at first 0. Places 0 to 7 lie on one line, 8 to 15 on the next, and so on'],
      ['look(place)', '2 ns, or 60', 'Read a place. 60 ns if another core has changed this line since you last had it'],
      ['put(place, number)', '2 ns, or 90', 'Write a place. 90 ns if any other core has touched this line since your last put'],
      ['swap_if(place, old, new)', '20 ns, or 108', 'If the place holds old, write new and return True. Otherwise return False. Nobody can come in between'],
      ['clock()', 'free', 'The nanosecond it is now on this core'],
    ],
    driver: DESK,
    start: `# Place 0 is the key: 0 means free, 1 means taken. The note hangs on places 8 to 15.
def write(numbers):
    while not swap_if(0, 0, 1):
        pass
    for i in range(8):
        put(8 + i, numbers[i])
    put(0, 0)

def read():
    while not swap_if(0, 0, 1):
        pass
    numbers = [look(8 + i) for i in range(8)]
    put(0, 0)
    return numbers
`,
    setup(r, w) {
      const n = [10, 250, 900][w], C = [2, 4, 6][w], R = [30, 300, 850][w], notes: Sheet[] = []; let t = 1000;
      // In every place, a number comes back only after 900 notes. So each number tells which note it came from, and no number can be worked out from another.
      const deal = Array.from({ length: 8 }, () => shuffle(Array.from({ length: 900 }, (_, i) => 100 + i), r.rnd) as number[]);
      for (let k = 0; k < n; k++) { notes.push({ n: k + 1, at: Math.round(t), num: deal.map(d => d[k]), from: Infinity, to: Infinity }); t += !w ? 5000 : r.rnd() < .5 ? 500 + r.rnd() * 300 : 1000 + r.rnd() * 3000 }
      const zero: Sheet = { n: 0, at: 0, num: Array(8).fill(0), from: 0, to: 0 };
      const people = Array.from({ length: C }, (_, c) => ({ c, at: c ? 1500 + c * 300 : 0, left: c ? R : n, from: 0, away: 0, until: 0, said: 0, fuse: w && c ? 40 + Math.floor(r.rnd() * 200) : Infinity, busy: '' }));
      r.total = n + (C - 1) * R; r.dawn = Math.round(t * 1.4 + 60000); r.world = { C, R, gap: t / R, notes, all: [zero, ...notes], newest: zero, nx: 0, m: memory(72), people, w, bad: null as null | { from: number[]; c: number; why: string }, ns: 0, reads: 0, torn: 0, slow: 0 };
    },
    consts: r => ({ CORE: 0, PLACES: r.world.m.val.length }),
    api: r => {
      const w = () => r.world, LIMIT = 4000, me = (vm: VM) => w().people[w().vms.indexOf(vm)];
      /** Now and then the system takes the core of a reader away, in the middle of something. */
      const act = (vm: VM, cost: number) => { const p = me(vm); vm.charge(cost); if (p.busy === 'read' && --p.fuse <= 0) { const n = 8000 + Math.floor(r.rnd() * 14000); p.fuse = [0, 260, 190][w().w] * (.5 + r.rnd()); p.away += n; p.until = vm.now + n; vm.sleep(n) } if (vm.now - p.from - p.away > 200000) raise('RuntimeError', `core ${p.c} is still inside ${p.busy}() after 200,000 ns. Is it waiting for something that never comes?`) };
      const go = (vm: VM) => cores(r, vm, w().C, DESK);
      const core = (vm: VM) => { const p = me(vm); if (!p.busy) raise('RuntimeError', 'the board can only be touched inside write() and read()'); return p };
      const settle = (vm: VM, p: any, kind: string, why: string) => { const road = (p.c * 7 + p.left) % 40; p.busy = ''; if (!kind) { r.good++; if (p.left % 4 === 0) r.emit('send', { road, late: false }); return } if (kind === 'late') { r.late++; w().slow++ } else { r.lost++; w().torn++ } wrong(r, vm, why); r.emit(kind === 'late' ? 'send' : 'lost', { road, late: true }) };
      return {
        clock: vm => vm.now,
        _on: vm => { go(vm); if (vm !== r.vm) return me(vm).left > 0; const s = w(); while (s.nx >= s.notes.length && r.left > 0) { rest(r, vm.now + 500); go(vm) } return r.left > 0 },
        _note: vm => { const s = w(), p = me(vm), x: Sheet = s.notes[s.nx]; rest(r, x.at); go(vm); s.nx++; p.busy = 'write'; p.from = x.from = vm.now; p.said = 0; return new Tuple(x.num.slice()) },
        _start: vm => { go(vm); const p = me(vm); if (p.at > vm.now) vm.sleep(Math.ceil(p.at - vm.now)); go(vm); p.busy = 'read'; p.from = vm.now; p.away = 0; p.said = 0; return null },
        _done: (vm, [x]) => {
          go(vm); const s = w(), p = me(vm), now = vm.now, took = now - p.from - p.away; p.left--; const no = p.said ? `. swap_if() said no ${p.said} times` : '', gone = s.people.find((q: any) => q !== p && q.until > p.from && q.until - 8000 < now), who = gone && p.said ? `, while core ${gone.c} was away` : '';
          if (!p.c) { const n: Sheet = s.notes[s.nx - 1]; n.to = now; s.newest = n; r.emit('light', { road: n.n % 40 }); settle(vm, p, took > LIMIT ? 'late' : '', `core 0 needed ${took.toLocaleString('en')} ns to hang up note ${n.n}${no}${who}`); return null }
          p.at = p.at + s.gap * (.6 + r.rnd() * .75); s.ns += took; s.reads++; const a: number[] = x instanceof List || x instanceof Tuple ? x.a as number[] : []; let k = s.nx; while (k > 0 && s.all[k].from > now) k--;
          // From which note does each number come? The newest one that has it.
          const from = Array.from({ length: 8 }, (_, i) => { for (let j = k; j >= Math.max(0, k - 400); j--) if (s.all[j].num[i] === a[i]) return j; return -1 }), n = from[0], one = a.length === 8 && n >= 0 && from.every(y => y === n);
          if (!one) { const why = a.length !== 8 ? `read() must return 8 numbers. Core ${p.c} got ${x instanceof List || x instanceof Tuple ? a.length + ' numbers' : typeName(x ?? null)}` : from.every(y => y < 0) ? `core ${p.c} returned numbers that are on no note` : `core ${p.c} read numbers of different notes: ${[...new Set(from)].map(y => y < 0 ? 'no note at all' : 'note ' + y).join(' and ')}`; s.bad = { from, c: p.c, why }; settle(vm, p, 'torn', why) }
          else if (s.all[n + 1] && s.all[n + 1].to <= p.from) { const why = `core ${p.c} read note ${n}, but note ${n + 1} was already up when it began`; s.bad = { from, c: p.c, why }; settle(vm, p, 'old', why) }
          else settle(vm, p, took > LIMIT ? 'late' : '', `core ${p.c} needed ${took.toLocaleString('en')} ns for one read${no}${who}`); return null;
        },
        look: (vm, [x]) => { go(vm); const p = core(vm), m = w().m, i = place(m, x), v = m.val[i]; act(vm, reach(m, p.c, i, false)); return v },
        put: (vm, [x, y]) => { go(vm); const p = core(vm), m = w().m, i = place(m, x); m.val[i] = plain(y, 'put'); m.tag[i] = w().nx; m.when[i] = vm.now; act(vm, reach(m, p.c, i, true)); return null },
        swap_if: (vm, [x, o, y]) => { go(vm); const p = core(vm), m = w().m, i = place(m, x), old = plain(o, 'swap_if'), v = plain(y, 'swap_if'), ok = m.val[i] === old; if (ok) { m.val[i] = v; m.when[i] = vm.now } else p.said++; act(vm, ATOM + reach(m, p.c, i, true)); return ok },
      };
    },
    judge: r => r.world.torn ? `${r.world.torn} answer${r.world.torn === 1 ? ' was' : 's were'} wrong` : '',
    score: r => Math.round(r.world.ns / (r.world.reads || 1)), unit: 'ns for a read, on average',
    view: r => {
      const s = r.world, m: Memory = s.m, now = r.vm.now, b = s.bad;
      return [
        { kind: 'grid', label: `The board after ${s.nx} notes, 8 places on a line. Bright: just written. Done: newest note`, w: 8, v: m.val.map((_, i) => m.when[i] < 0 ? 0 : now - m.when[i] < 200 ? 2 : m.tag[i] === s.nx ? 4 : 1) },
        { kind: 'cells', label: 'What each core does. Red: the system took it away in the middle of a read', v: s.people.map((p: any) => p.until > now ? 'away' : p.busy || 'rests'), bad: s.people.flatMap((p: any) => p.until > now ? [p.c] : []), mark: s.people.flatMap((p: any) => p.busy && p.until <= now ? [p.c] : []) },
        { kind: 'cells', label: b ? `A wrong answer of core ${b.c}. For each of its 8 numbers: the note it came from` : `No wrong answer yet. ${s.slow} were late`, v: b ? b.from.map((x: number) => x < 0 ? '?' : x) : [], bad: b ? b.from.flatMap((x: number, i: number) => x !== Math.max(...b.from) ? [i] : []) : [] },
      ];
    },
    hints: ['Look at the middle panel when things stop. A core was taken away, and it had the key in its pocket. Who waits now? If you have already thrown the key away, look at the lowest panel. Of which notes is the wrong answer made?', 'A reader changes nothing. Why should it stop the others at all? Could it just read, and afterwards find out whether what it read was whole?', 'The writer can leave a trace that never repeats: a counter that only grows. One mark after the work is not enough, because a reader can begin and finish while the writer is in the middle. Two copies that look the same are not enough either. And if you use several sheets in turn: "it is still sheet 3" does not mean that nothing happened. Eight notes later it is sheet 3 again.', 'count = 0\ndef write(numbers):\n    global count\n    ...          # leave a trace: I am changing it now\n    for i in range(8):\n        put(1 + i, numbers[i])\n    ...          # and another one: done\n\ndef read():\n    while True:\n        before = look(0)\n        numbers = [look(1 + i) for i in range(8)]\n        if ...:  # which two things must be true now?\n            return numbers'],
    card: { name: 'Seqlock, read-copy-update, and the ABA problem', plain: 'Readers take no lock. The writer makes a counter odd, changes the data, and makes it even again. A reader accepts what it read only if the counter was even and is still the same.', work: 'Linux reads the clock this way: clock_gettime() copies the time data and tries again if the counter moved. The other road is read-copy-update: write the new version somewhere else, then change one pointer. Readers never wait, but you must know when nobody uses an old version any more. That is the hard part, and C++26 has std::rcu_domain and std::hazard_pointer for it. If a pointer went from A to B and back to A, compare-and-swap says that nothing changed: this is the ABA problem, and a counter beside the pointer cures it. Tonight every touch happens in the order you wrote. A real compiler and a real processor may reorder them, so in C++ the counter is a std::atomic, the data is read with atomic loads too, and fences (acquire, release) keep the order. ThreadSanitizer finds what you forgot.', practise: 'In C++, write a seqlock for a struct of 8 numbers that must always add up to 0. One thread writes, three threads read and check the sum, for ten seconds. Then remove the second look at the counter and see how long it stays right.', say: 'When is a seqlock a bad choice? Think of a writer that never rests, of a writer that dies in the middle, and of data that contains pointers.', twist: 'Two cores want to write. What must change on the writer side, and why do the readers not even notice?' },
    found: ['Nobody stands in line in front of the board any more. They look up, look twice, and go. It is quieter now, like a library.', 'Piet has a word for the people who read the first half and then tell the whole street. He says it politely, in his own language, and does not translate it.'],
  },
  {
    id: 'the-short-wire', boss: true, storm: .7, title: 'The short wire', job: 'From the wire to the harbour in a thousand nanoseconds', need: [1, .98, .98], sizes: ['12 chances, 10,000 ns for each', '200 chances, 1,000 ns for each', '1,000 chances, 1,000 ns for each'], par: 374, place: 'network', words: ['Sent or written down', 'Late, lost or wrong', 'Still to come'],
    brief: ['"Now everything," says Piet. Prices come in on the wire. For some goods he has a rule: a limit, and how many pieces to buy for each cent under it. If a price is under the limit of its good, buy (limit - price) * each pieces. The order must leave within LIMIT ns after message.at. A price that is not under the limit must never be bought.', 'This time you have two cores. wire() runs on core 0, which is connected to the harbour. desk() runs on core 1 at the same time. New rules come as notes, take_note(), and take 1,500 ns to read. A new rule must be in use 6,000 ns after its note came. Every order must also be written down in the book, exactly as it was sent, with the ns from message.at until send() was done, give or take half of LIMIT. The book takes 1,500 ns for a line, but it has no hurry.', 'The two cores share only the PLACES. Slips work as you know them: the harbour gives each one back in a message of the kind \'back\', and nobody may write on it before that. When the market runs, prices come every 500 ns, and new rules come at the same moment.'],
    calls: [
      ['wire()', 'you write this', 'Core 0 runs this once. Only this core is connected to the harbour'],
      ['desk()', 'you write this', 'Core 1 runs this once, at the same time. It has its own copy of your variables'],
      ['is_open()', '1 ns', 'True while something is still to be sent or to be written down'],
      ['clock()', '20 ns', 'The nanosecond it is now'],
      ['CORE', 'free', 'The number of the core that runs this copy of your program: 0 or 1'],
      ['LIMIT', 'free', 'How many ns the harbour allows from message.at until the order is there'],
      ['GOODS', 'free', 'How many goods there are, numbered from 0'],
      ['HELD', 'free', 'The harbour never keeps more slips than this at once'],
      ['PLACES', 'free', 'How many places the two cores share, numbered from 0'],
      ['poll()', '10 ns and the wait', 'Look at the wire without a pause, for at most 1,000 ns. None, or a message. .kind is \'price\' (with .id, .good, .price such as \'3.25\', and .at) or \'back\' (with .slip)'],
      ['wait_message()', 'the wait', 'Sleep until there is a message. The core needs 3,000 ns to wake up'],
      ['take_note()', '1,500 ns, or 100', 'The next note from Piet: .good, .limit and .each. None after 100 ns if there is no new one. A first note for every good is there from the beginning'],
      ['make(n=1)', '60 ns, and 2 a slip', 'A list of n new slips from the system. 1,500 ns more if it has to walk to the store'],
      ['drop(slips)', '30 ns, and 1 a slip', 'Give a list of slips back to the system. 1,500 ns more if it has to walk to the store'],
      ['send(slip, message, cents, count)', '60 ns, and the slip', 'Send an order. As before: 100 ns more for a slip that is far away, 1,500 ns more if nothing has gone this way for 20,000 ns'],
      ['practise(slip)', '60 ns, and the slip', 'Does all that send() does, but the slip stays here'],
      ['write_down(id, cents, count, took)', '1,500 ns', 'One line in the book: the id of the message, what you sent, and the ns from message.at until send() was done'],
      ['look(place)', '2 ns, or 60', 'Read a shared place. 60 ns if the other core has changed its line of 8 places'],
      ['put(place, number)', '2 ns, or 90', 'Write a shared place. 90 ns if the other core has touched its line'],
    ],
    driver: BOTH,
    start: `# One core does everything, one thing after the other.
def wire():
    notes = {}
    while is_open():
        note = take_note()
        while note:
            notes[note.good] = note
            note = take_note()
        m = wait_message()
        if m.kind == 'back':
            drop([m.slip])
            continue
        note = notes[m.good]
        cents = int(float(m.price) * 100)
        if cents < note.limit:
            count = (note.limit - cents) * note.each
            send(make(1)[0], m, cents, count)
            write_down(m.id, cents, count, clock() - m.at)

def desk():
    pass
`,
    setup(r, w) {
      const G = 12, N = [12, 200, 1000][w], rules: Rule[][] = [], prices: Price[] = [], notes: { h: Host; r: Rule }[] = [], each = () => 1 + Math.floor(r.rnd() * 9), limit = () => 300 + Math.floor(r.rnd() * 1700); let t = 30000, chances = 0, k = 0, told = 0;
      for (let g = 0; g < G; g++) rules.push([{ good: g, limit: limit(), each: each(), at: 0 }]);
      const price = (buy: boolean, slow = 0) => {
        const at = Math.round(t), g = Math.floor(r.rnd() * G), a = rules[g], old = a[a.length - 1];
        // Prices and limits move together: often a new note for the same good comes at nearly the same moment.
        const when = Math.round(at - 1720 + r.rnd() * 420); if (w && when > told + 3000 && when > old.at + 8000 && r.rnd() < .6) { const now = { good: g, limit: limit(), each: each(), at: when }; while (now.each === old.each) now.each = each(); a.push(now); told = when }
        // Whichever of the notes of the last moments core 0 knows, the answer is the same: buy, or do not buy.
        const live = a.filter((q, i) => !a[i + 1] || a[i + 1].at > at - 7000).map(q => q.limit), lo = Math.min(...live), hi = Math.max(...live); let c = buy ? lo - 1 - Math.floor(r.rnd() * 60) : hi + Math.floor(r.rnd() * 200); if (!w) c = buy ? c - c % 25 : c + 25 - c % 25;
        const id = prices.length + 1; prices.push({ h: new Host('price', { kind: 'price', id, good: g, price: cents(c), at: 0 }), id, good: g, at, cents: c, buy: c < lo, keep: Math.round(3000 + slow + r.rnd() * (5000 + slow)), s: 0, cents2: 0, count: 0, took: 0, why: [], line: 0 }); if (c < lo) chances++;
      };
      while (chances < N) {
        const mode = !w ? 0 : k++ % 3; // single prices, a rush, silence
        if (!mode) for (let i = 0; i < 14 && chances < N; i++) { price(r.rnd() < .5); t += w ? 1500 + r.rnd() * 5000 : 8000 + r.rnd() * 6000 }
        else if (mode === 1) for (let i = 0; i < [0, 60, 90][w] && chances < N; i++) { price(r.rnd() < .65, 25000); t += (i < 12 ? 700 : 480) * (.8 + r.rnd() * .4) }
        else for (let i = 0; i < 3 && chances < N; i++) { t += 30000 + r.rnd() * 25000; price(true); t += 600 } if (w) t += 6000;
      }
      for (const a of rules) for (const x of a) notes.push({ r: x, h: new Host('note', { good: x.good, limit: x.limit, each: x.each }) }); notes.sort((a, b) => a.r.at - b.r.at || a.r.good - b.r.good);
      r.total = chances * 2; r.dawn = Math.round(t * 1.3 + 700000); r.world = { ...paper(), G, HELD: 200, m: memory(4096), rules, prices, notes, nn: 0, next: 0, due: 0, t0: -1, back: [] as [number, Slip, Price][], byP: new Map(prices.map(x => [x.h, x])), took: [] as number[], tail: [] as Price[], worst: null as Price | null, debt: 0, hist: [] as number[], tick: 0, mad: 0, dear: 0, odd: 0, LIMIT: w ? 1000 : 10000 };
    },
    consts: r => ({ CORE: 0, GOODS: r.world.G, LIMIT: r.world.LIMIT, HELD: r.world.HELD, PLACES: r.world.m.val.length }),
    api: r => {
      const w = () => r.world, LIMIT: number = r.world.LIMIT, STALE = 6000, core = (vm: VM) => w().vms.indexOf(vm) as number, go = (vm: VM) => { cores(r, vm, 2, BOTH); while (vm === r.vm && vm.now > w().tick) { keep(w().hist, w().debt, 70); w().tick += Math.ceil(r.dawn / 160) } };
      const only = (vm: VM, f: string) => { go(vm); if (core(vm)) raise('RuntimeError', `only core 0 is connected to the harbour. ${f}() does not work in desk()`) };
      const book = (vm: VM, x: Price, ok: boolean, why = '') => { x.line = ok ? 1 : 2; if (ok) r.good++; else { r.lost++; wrong(r, vm, why); r.emit('lost', { road: x.id % 40 }) } };
      /** Chances that nobody took, and orders that nobody wrote down. */
      const look = (vm: VM) => { const s = w(); if (s.t0 < 0) return; for (; s.due < s.prices.length && r.vm.now - s.t0 - s.prices[s.due].at > 400000; s.due++) { const x: Price = s.prices[s.due]; if (!x.buy) continue; if (!x.s) { x.s = 2; r.late++; wrong(r, vm, `price ${x.id} was under the limit, and no order was sent`); if (!x.line) book(vm, x, false) } else if (!x.line) { s.debt--; book(vm, x, false, `order ${x.id} was sent, but nobody wrote it down`) } } };
      const next = (vm: VM, end: number): Val => {
        const s = w(), o: Price | undefined = s.prices[s.next], b = s.back[0], at = Math.min(o ? o.at + s.t0 : Infinity, b ? b[0] : Infinity); if (at > end) { rest(r, Math.min(end, r.dawn + 1)); go(vm); return null } rest(r, at); go(vm); if (r.left <= 0) return null;
        if (b && b[0] === at) { s.back.shift(); const [, sl, x] = b; if (sl.out?.h === x.h) { if (sl.out.end === 3 && x.s === 1) { x.s = 3; r.good--; r.lost++; r.emit('lost', { road: x.id % 40 }) } sl.out = null } return new Host('back', { kind: 'back', slip: sl.h }) }
        s.next++; o!.h.at.at = o!.at + s.t0; if (o!.buy) r.emit('sign', { road: o!.id % 40 }); return o!.h;
      };
      const open = (vm: VM) => { const s = w(); if (s.t0 < 0) s.t0 = vm.now; look(vm) };
      const settle = (vm: VM, x: Price, v: number, n: number) => {
        const s = w(), t = vm.now - s.t0, road = x.id % 40; x.took = t - x.at; x.cents2 = v; x.count = n; s.took.push(x.took); keep(s.tail, x, 40); const a: Rule[] = s.rules[x.good], ok = a.filter((q, i) => (!i || q.at <= t) && !(a[i + 1] && a[i + 1].at < x.at - STALE));
        const bad = (why: string) => { x.s = 4; r.lost++; wrong(r, vm, why); r.emit('lost', { road }) }; s.debt++;
        if (!x.buy) { x.s = 4; s.debt--; x.line = 3; if (ok.some(q => (q.limit - v) * q.each === n)) return; s.dear++; wrong(r, vm, `price ${x.id} was ${cents(x.cents)} and not under the limit of ${cents(ok[ok.length - 1].limit)}, and you bought`); return }
        if (v !== x.cents) return bad(`price ${x.id} said ${cents(x.cents)}, which is ${x.cents} cents. Your order said ${v}`);
        if (!ok.some(q => (q.limit - v) * q.each === n)) { s.mad++; const mix = ok.some(q => ok.some(z => (q.limit - v) * z.each === n)), old = a.some(q => (q.limit - v) * q.each === n); return bad(`order ${x.id} was for ${n} pieces. ${mix ? 'That is the limit of one note and the number of another' : old ? 'That comes from a note that was replaced long ago' : `The note says ${(ok[ok.length - 1].limit - v) * ok[ok.length - 1].each}`}`) }
        if (x.took > LIMIT) { x.s = 2; r.late++; x.why = spent(s, vm.now - x.took, vm.now); s.worst = x; const k = [0, 1, 2, 3, 4, 5].reduce((b, i) => x.why[i] > x.why[b] ? i : b, 0); wrong(r, vm, `order ${x.id} left ${x.took.toLocaleString('en')} ns after its price came. ${x.why[k] < 200 ? 'Too much work for each price' : `${x.why[k].toLocaleString('en')} ns of that: ${['the system fetched or put away slips', 'slips that were far away', 'the way out was cold', 'lines that the other core had', 'notes and the book', 'core 0 was waking up'][k]}`}`); r.emit('send', { road, late: true }) }
        else { x.s = 1; r.good++; r.emit('send', { road, late: false }) }
      };
      return {
        is_open: vm => { go(vm); vm.charge(1); return r.left > 0 },
        _rest: vm => { vm.sleep(Math.max(1, r.dawn - 1 - vm.now)); vm.done = true; return null },
        clock: vm => { go(vm); vm.charge(20); return vm.now },
        poll: vm => { only(vm, 'poll'); open(vm); vm.charge(10); return next(vm, vm.now + 1000) },
        wait_message: vm => { only(vm, 'wait_message'); open(vm); const s = w(), t = vm.now, m = next(vm, r.dawn + 1); if (vm.now > t) spend(vm, s, ASLEEP, 3000); return m },
        take_note: vm => { go(vm); const s = w(), x = s.notes[s.nn], now = vm.now - Math.max(0, s.t0); if (!x || x.r.at > (s.t0 < 0 ? 0 : now)) { if (core(vm)) vm.charge(100); else spend(vm, s, WRITING, 100); return null } s.nn++; if (core(vm)) vm.charge(1500); else spend(vm, s, WRITING, 1500); return x.h },
        make: (vm, [x]) => { go(vm); return make(vm, w(), x) },
        drop: (vm, [x]) => { go(vm); return drop(vm, w(), x) },
        practise: (vm, [x]) => { only(vm, 'practise'); touch(r, vm, w(), slipOf(w(), x, 'practise')); wayOut(vm, w()); return null },
        send: (vm, [x, m, c, n]) => { only(vm, 'send'); const s = w(), o: Price = s.byP.get(m) ?? raise('TypeError', `send() needs a message of the kind 'price', not ${typeName(m ?? null)}`), sl = slipOf(s, x, 'send'), v = int(c, 'the price in cents', 0), k = int(n, 'the count', 1); touch(r, vm, s, sl); wayOut(vm, s); if (o.s) { if (o.took) raise('ValueError', `an order for price ${o.id} was already sent`); return null } sl.out = { h: o.h, id: o.id, end: 0 } as Order; fly(s.back, vm.now + o.keep, sl, o); settle(vm, o, v, k); return null },
        write_down: (vm, [a, b, c, d]) => {
          go(vm); const s = w(), id = int(a, 'the id of the message', 1, s.prices.length), v = int(b, 'the price in cents'), n = int(c, 'the count'), t = num(d, 'the time it took'), x: Price = s.prices[id - 1]; if (core(vm)) vm.charge(1500); else spend(vm, s, WRITING, 1500);
          if (!x.took) raise('ValueError', `nothing was sent for price ${id}, so there is nothing to write down`); if (x.line) return null; s.debt--;
          const off = v !== x.cents2 || n !== x.count ? `the book says ${n} pieces at ${v} for order ${id}, but you sent ${x.count} at ${x.cents2}` : Math.abs(t - x.took) > LIMIT / 2 ? `the book says that order ${id} took ${Math.round(t).toLocaleString('en')} ns. From the wire to the harbour it took ${x.took.toLocaleString('en')}` : ''; if (off) s.odd++; book(vm, x, !off, off); return null;
        },
        look: (vm, [x]) => { go(vm); const m = w().m, i = place(m, x), v = m.val[i], c = core(vm), n = reach(m, c, i, false); if (n > MINE && !c) spend(vm, w(), BOARD, n); else vm.charge(n); return v },
        put: (vm, [x, y]) => { go(vm); const m = w().m, i = place(m, x), c = core(vm); m.val[i] = plain(y, 'put'); const n = reach(m, c, i, true); if (n > MINE && !c) spend(vm, w(), BOARD, n); else vm.charge(n); return null },
      };
    },
    judge: r => { const s = r.world; return s.dear ? `you bought ${s.dear} time${s.dear === 1 ? '' : 's'} at a price that was not under the limit` : s.mad ? `${s.mad} order${s.mad === 1 ? '' : 's'} had a number that no note allows` : '' },
    score: r => top(r.world.took, .99), unit: 'ns for the slowest 1 in 100',
    view: r => {
      const s = r.world, t: Price[] = s.tail, o: Price | null = s.worst;
      return [
        { kind: 'bars', label: `From the wire to the harbour, in ns, for the last orders. The line is ${s.LIMIT}. Red: late or wrong`, v: t.map(x => Math.min(s.LIMIT * 3, x.took)), max: s.LIMIT * 3, limit: s.LIMIT, bad: t.flatMap((x, i) => x.s > 1 ? [i] : []) },
        { kind: 'bars', label: o ? `Where the ${o.took} ns of late order ${o.id} went on core 0` : 'No order was late yet', v: o ? o.why : [0, 0, 0, 0, 0, 0, 0], names: ['system', 'far slips', 'cold way', 'lines', 'pen', 'asleep', 'the rest'] },
        { kind: 'line', label: `Orders that are not in the book yet. Wrong in the book: ${s.odd}. Wrong count: ${s.mad}. Too dear: ${s.dear}`, v: s.hist.slice() },
      ];
    },
    hints: ['The middle panel shows where the ns of a late order went. At first it is sleep, the pen and the system. Which of these must happen between a price and its order? Everything else belongs somewhere else, or some other time.', 'Core 1 has time. What can it do for core 0, and how do the two talk? One of them writes the rules and the other reads them. For the orders it is the other way round. Who may write which place?', 'Two pieces are needed. For the rules: a limit and a number that belong together, read without waiting for anybody. For the book: a round row of places with one index for the writer and one for the reader, long enough for a whole rush. Put the order in first and move the index last. Then the old faults: slips from the system, a cold way out, a price that loses a cent. And core 1 should look for new rules before every single line in the book.', 'def wire():\n    free = make(HELD)\n    while is_open():\n        m = poll()\n        if m is None:\n            ...                    # keep the way warm\n        elif m.kind == \'back\':\n            ...\n        else:\n            limit, each = rule(m.good)   # shared places, whole or not at all\n            ...                    # cents, decide, send\n            ...                    # then leave a line for core 1\n\ndef desk():\n    while is_open():\n        note = take_note()\n        if note:\n            ...                    # hang up the rule\n        elif ...:                  # is there a line that is not in the book?\n            ...                    # one line, then look for notes again'],
    card: { name: 'Tick to trade: the hot path and everything that is kept off it', plain: 'Draw one short line from the packet to the order. Whatever does not have to be on that line goes to another core, to another time, or away.', work: 'Good software needs somewhere between a few hundred ns and a few microseconds for this, and the simplest decisions run in hardware (FPGA) in less. Real programs read the network card directly, without the kernel (kernel bypass: DPDK, ef_vi). They run on pinned cores, use a ring with one writer and one reader for the log, a seqlock or one packed 64-bit number for settings, pools for orders, and they measure every order in production from a clock in the network card. The C++ words are std::atomic with acquire and release, alignas(64) to keep the two indexes on different lines, __rdtsc for the clock and _mm_pause in the waiting loop. This night leaves out a lot: fees, other traders who are faster, a book with many prices, orders that are only partly filled, and the risk checks that no real order may skip. It is a machine to learn from, not advice.', practise: 'Build it in C++: one thread makes fake prices, one decides, one writes a log file, with your own ring between them. Record the time of each order in a histogram, and look at 50, 99 and 99.9 percent.', say: 'Tell the whole way of one price aloud, from the network card to the order, with a number of ns for each step. Which step would you make faster first, and how would you prove that it helped?', twist: 'The log ring is full, because the disk stands still for a second. Do you stop trading, lose log lines, or wait? Which of these would your risk officer accept?' },
    found: ['The last order of the night leaves in time. Piet counts the book against the slips, and then the slips against the book. "Correct," he says, and takes off his glasses. It is the longest speech anybody in the shop has heard from him.', 'Later you stand on the roof with him, and he puts the stopwatch away. The Far Light is slow. Between two blinks a letter could cross the street a million times. Piet counts under his breath, twice, and writes one word on the back of a slip.', 'The sixteenth word is BREAD.'],
  },
];
