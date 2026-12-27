import { Cls, Deque, Dict, Fn, Inst, List, PSet, raise, Tuple, typeName, type Val, type VM } from '../../lang/vm.ts';
import { Bound, Iter } from '../../lang/vals.ts';
import { O } from '../../lang/compile.ts';
import { callable } from '../../lang/lib.ts';
import type { Night, Panel, Run } from '../run.ts';
import { Flt, gap, int, num, Host } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const between = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
/** 65535 becomes 65,535. */
const th = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const MS = 10; // ticks in a millisecond on the nights with a slow loop: do-not-wait and one-press

// ---- the chip of knock-knock and round-and-round: every step of the player's code takes a tick, and an interrupt can cut in after any of them ----
const IN = 12, OUT = 10; // ticks to enter and to leave the function, like the 12 and 10 cycles of a small ARM chip
type Chip = {
  f: Val; held: boolean; inside: boolean; /** One knock can wait at the door. A second one is forgotten. */ pend: boolean; /** When the next thing happens outside, or Infinity. */ at: number; /** Does that thing. Must move `at` forward. */ fire: () => void;
  /** Called when the player's function is about to run, and after it. */ enter?: () => void; leave?: (from: number) => void; used: number; /** Looks at the step that comes next. */ peek?: (vm: VM, n: number) => void;
};
const newChip = (): Chip => ({ f: null, held: false, inside: false, pend: false, at: Infinity, fire: () => { }, used: 0 });
/** Lets the world outside catch up, and runs the player's function if something knocked and the door is open. */
const serve = (vm: VM, c: Chip) => {
  for (; ;) {
    while (c.at <= vm.now) c.fire(); if (!c.pend || c.inside || c.held || !c.f) return;
    c.pend = false; c.inside = true; const from = vm.now; c.enter?.(); try { vm.charge(IN); vm.call(c.f, []); vm.charge(OUT) } finally { c.inside = false; c.used += vm.now - from } c.leave?.(from);
  }
};
/** Puts the player's program on the chip. The machine counts its steps in vm.steps, so that counter is where a step takes its tick and where an interrupt cuts in: between two steps, never inside one. */
const install = (r: Run, c: Chip) => {
  let cur!: VM; Object.defineProperty(r, 'vm', { configurable: true, enumerable: true, get: () => cur, set: (vm: VM) => { cur = vm; let n = 0; Object.defineProperty(vm, 'steps', { configurable: true, get: () => n, set: x => { n = x; vm.charge(1); if (vm.now >= c.at || c.pend) serve(vm, c); if (c.peek) c.peek(vm, n) } }) } });
};
/** A race detector for numbers: the main program reads a name, the player's function changes it, and then the main program writes over it. */
const watch = (c: Chip, s: any, tell: (name: string) => void = () => { }) => {
  const read = new Map<string, number>(), wrote = new Map<string, number>(); s.clash = null; s.clashes = 0;
  c.peek = (vm, n) => {
    const f = vm.fr[vm.fr.length - 1]; if (!f) return; const op = f.p.ops[f.pc], x = f.p.args[f.pc]; if (op === O.LOADG) { if (!c.inside) read.set(x, n); return } if (op !== O.STOREG || typeof f.st[f.st.length - 1] !== 'number') return;
    if (c.inside) wrote.set(x, n); else { if ((wrote.get(x) ?? 0) > (read.get(x) ?? Infinity)) { s.clashes++; s.clash = { name: x, line: f.p.lines[f.pc] }; tell(x) } read.delete(x) }
  };
};
const clash = (s: any) => `Your function changed ${s.clash.name}, then line ${s.clash.line} wrote over it. ${s.clashes} time${s.clashes === 1 ? '' : 's'} so far`;
/** Time goes by inside one call of the world, and interrupts still cut in. */
const pass = (r: Run, c: Chip, ticks: number, idle = false) => { const vm = r.vm, end = vm.now + ticks; while (vm.now < end) { const d = Math.max(0, Math.min(end, c.at) - vm.now); if (idle) { r.waited += d; vm.sleep(d) } else vm.charge(d); serve(vm, c) } };
/** Sleeps until the function has run, something waits at the door, the moment `wake` comes, or a thousand ticks have passed. */
const doze = (r: Run, c: Chip, wake = Infinity) => {
  if (c.inside) raise('RuntimeError', 'sleep() inside the function that the chip calls would never end. Only the main program may sleep');
  const vm = r.vm, end = Math.min(vm.now + 1000, wake), was = c.used; while (vm.now < end && c.used === was && !c.pend) { const d = Math.max(0, Math.min(end, c.at) - vm.now); r.waited += d; vm.sleep(d); serve(vm, c) }
};
const hook = (c: Chip, f: Val, name: string) => { if (!callable(f)) raise('TypeError', f === null ? `${name}() needs a function, not None. Write ${name}(knock), not ${name}(knock())` : `${name}() needs a function, not ${typeName(f)}. Write its name without brackets`); c.f = f };
/** A line of the player's own code, short enough for a label. */
const codeLine = (r: Run, n: number) => { const s = (r.code.split('\n')[n - 1] ?? '').trim(); return s.length > 27 ? s.slice(0, 26).trimEnd() + '…' : s };

// ---- do-not-wait ----
type Pulse = { due: number; open: number; shut: number; st: 0 | 1 | 2 };
type Engine = { n: number; every: number; drop: number; plan: number[]; k: number; cur: Pulse | null; open: boolean; log: Pulse[] };
const SLACK = 50 * MS, RING = 200 * MS;

// ---- knock-knock ----
type Lump = { at: number; w: number; line: number; deaf: boolean };
type Span = [row: number, from: number, to: number, red?: boolean];
const HEAVY = 200, JAM = 6000;

// ---- one-press ----
type Press = { b: number; at: number; up: number; long: boolean; st: 0 | 1 | 2 };
/** Is the contact closed at this tick? Every number in the list flips it. */
const closed = (e: number[], t: number) => { let lo = 0, hi = e.length; while (lo < hi) { const m = (lo + hi) >> 1; if (e[m] <= t) lo = m + 1; else hi = m } return lo % 2 === 1 };

// ---- round-and-round ----
const ROOM = 80, SHIPS = 'TUG BARGE PILOT FERRY SCHOONER DREDGER'.split(' '), DOES = ['ASKS FOR', 'WAITS AT', 'LEAVES', 'IS LATE FOR', 'TURNS BACK TO'], PLACES = 'PIER,THE WEST LOCK,BERTH,THE COAL QUAY,BUOY'.split(',');
/** Walks through everything the player's program can still reach: `out` are its lists, dicts and sets, `text` its longest text, `sum` how many things it keeps. Each letter counts, so a list of whole messages is no way round.
 *  Eight small objects are free, for a class or two with a few fields. More than that is a list in disguise. Lists that are being built inside a comprehension have a name that starts with a dot and are left out. */
const holds = (vm: VM, f: Val) => {
  const seen = new Set<Val>(), out: (List | Tuple | Deque | Dict | PSet)[] = [], todo: Val[] = [f, ...vm.g.values()]; let text = 0, sum = 0, small = 0;
  const env = (e: any) => { for (; e; e = e.up) for (const y of e.v) todo.push(y) }, frame = (f: any) => f.env.v.forEach((x: Val, i: number) => { if (f.p.names[i]?.[0] !== '.') todo.push(x) }), all = (a: Iterable<Val>, count: boolean) => { for (const y of a) if (typeof y === 'string') { if (y.length > text) text = y.length; if (count) sum += Math.max(0, y.length - 1) } else if (y !== null && typeof y === 'object') todo.push(y) };
  vm.fr.forEach(frame);
  while (todo.length && sum <= 9999) {
    const x = todo.pop(); if (typeof x === 'string') { if (x.length > text) text = x.length; continue } if (x === null || typeof x !== 'object' || seen.has(x)) continue; seen.add(x);
    if (x instanceof List || x instanceof Deque || x instanceof Tuple && x.a.length > 8) { out.push(x); sum += x.a.length; all(x.a, true) } else if (x instanceof Dict) { out.push(x); sum += x.m.size; all([...x.m.values()].flat(), true) } else if (x instanceof PSet) { out.push(x); sum += x.m.size; all(x.m.values(), true) }
    else if (x instanceof Tuple) { const more = ++small > 8; if (more) sum += x.a.length; all(x.a, more) } else if (x instanceof Inst) { const more = ++small > 8; if (more) sum++; all(x.d.values(), more) } else if (x instanceof Cls) { if (!x.sys) all(x.d.values(), false) }
    else if (x instanceof Bound) todo.push(x.self, x.f); else if (x instanceof Fn) { env(x.env); all(x.defs, false) } else if (x instanceof Iter && x.g && !x.g.done) frame(x.g.fr);
  }
  return { out, text, sum };
};
/** Letters that were taken from the wire and are not on the board yet. */
const waiting = (s: any) => Math.max(0, s.taken - (s.e ? s.ends[s.e - 1] : 0));

export const metalA: Night[] = [
  {
    id: 'do-not-wait', place: 'yard', title: 'Do not wait', job: 'Oil every engine on time and answer every call', need: [1, .97, .97], sizes: ['1 engine, nobody calls', '4 engines, 60 calls', '12 engines, 100 calls'], par: 4312, words: ['On time', 'Missed', 'Still to come'],
    brief: ['Down the river, past the last valley, the harbour city of Lowmere went quiet long ago. Its engine room did not. Under the quay, engines still turn. Juno Marsh looks after them and sleeps in the short pauses between two alarms. "You take the chip," she says. "It can do one thing at a time. That is enough, if you never stand still."',
      'Each engine wants oil again and again: open its valve every .every milliseconds, and shut it after .drop milliseconds. The first time is when clock() shows .first. Opening may be up to 50 ms late, and the valve may stay open up to 50 ms too long or too short. In between, ships call through the speaking tube. A caller hangs up after 200 ms.',
      'The chip is old. Ten ticks are one millisecond. Its clock has 16 bits: after 65,535 it shows 0 and goes on from there. Nobody knows at which number the night begins.'],
    calls: [['is_open()', 'free', 'True until the night is over'], ['ENGINES', 'free', 'A list of the engines. Each has .number, .every, .drop and .first'], ['clock()', '1 tick', 'The time in whole milliseconds, from 0 to 65535, and then from 0 again'], ['delay(ms)', '10 ticks for each ms', 'The chip counts to itself and does nothing else'], ['valve(number, open)', '2 ticks', 'Open the oil valve of an engine with True, shut it with False'], ['caller()', '2 ticks', 'The deck that is calling now, or None'], ['reply(deck)', '20 ticks', 'Answer this deck. True if somebody was still there']],
    start: `# Wait until it is time. Then open, wait, shut, wait.
delay(ENGINES[0].first - clock())
while is_open():
    for e in ENGINES:
        valve(e.number, True)
        delay(e.drop)
        valve(e.number, False)
        deck = caller()
        if deck:
            reply(deck)
        delay(e.every - e.drop)
`,
    setup(r, w) {
      const N = [1, 4, 12][w], len = [12000, 32000, 40000][w] * MS, calls = [0, 60, 100][w], start = w === 2 ? 65536 - between(r, 14000, 20000) : between(r, 100, 900);
      const engines: Engine[] = Array.from({ length: N }, (_, n) => { const every = w ? between(r, 450, 1500) : 1000, first = Math.round(every * (w ? .45 + r.rnd() * .5 : .4)), plan: number[] = []; for (let t = first; t < len / MS - 600; t += every) plan.push(t * MS); return { n, every, drop: Math.min(between(r, 60, 260), Math.floor(every * .35)), plan, k: 0, cur: null, open: false, log: [] } });
      const C: { at: number; deck: number; st: number }[] = []; let t = 500 * MS; for (let i = 0; i < calls; i++) { C.push({ at: Math.round(t), deck: 1 + Math.floor(r.rnd() * 9), st: 0 }); t += RING + 10 * MS + gap(r, (len - 1200 * MS) / calls - RING - 10 * MS) }
      r.total = C.length + engines.reduce((a, e) => a + e.plan.length, 0); r.dawn = Math.max(len, t) + 1500 * MS;
      r.world = { engines, C, c: 0, start, late: 0, oiled: 0, hosts: new List(engines.map(e => new Host('engine', { number: e.n, every: e.every, drop: e.drop, first: (start + e.plan[0] / MS) % 65536 }))) };
    },
    consts: r => ({ ENGINES: r.world.hosts }),
    api: r => {
      const w = () => r.world;
      const end = (e: Engine, p: Pulse, ok: boolean, why = '') => { p.st = ok ? 1 : 2; e.cur = null; keep(e.log, p, 12); if (ok) { r.good++; w().oiled++; w().late += Math.max(0, p.open - p.due); r.emit('send', { road: e.n, late: false }) } else { r.lost++; r.blame(why); r.emit('lost', { road: e.n }) } };
      const look = () => {
        const s = w(), now = r.vm.now;
        for (const e of s.engines as Engine[]) for (; ;) {
          if (e.cur) { if (now > e.cur.open + e.drop * MS + SLACK) { e.cur.shut = now; end(e, e.cur, false, `the valve of engine ${e.n} was still open after ${Math.round((now - e.cur.open) / MS)} ms. It wanted ${e.drop} ms`); continue } break }
          const due = e.plan[e.k]; if (due === undefined || now <= due + SLACK) break; e.k++; end(e, { due, open: -1, shut: -1, st: 0 }, false, `engine ${e.n} was due for oil, and nobody opened its valve within 50 ms`);
        }
        while (s.c < s.C.length && now > s.C[s.c].at + RING) { const c = s.C[s.c++]; if (!c.st) { c.st = 2; r.lost++; r.blame(`deck ${c.deck} called for 200 ms and nobody answered`); r.emit('dark', { road: 20 + c.deck }) } }
      };
      const ringing = () => { const s = w(), c = s.C[s.c]; return c && c.at <= r.vm.now && !c.st ? c : null };
      return {
        clock: () => { r.spend(1); look(); return (w().start + Math.floor(r.vm.now / MS)) % 65536 },
        delay: (_v, [x]) => { const d = num(x, 'the milliseconds'); if (d < 0) raise('ValueError', `delay() cannot wait ${d} ms. Time only goes forward`); r.spend(Math.round(Math.min(d, 1e7) * MS)); look(); return null },
        valve: (vm, [x, o]) => {
          const e: Engine = w().engines[int(x instanceof Host && x.kind === 'engine' ? x.at.number : x, 'the engine number', 0, w().engines.length - 1)]; r.spend(2); look(); const on = vm.truth(o), now = vm.now; if (on === e.open) return null; e.open = on;
          if (!on) { if (e.cur) { e.cur.shut = now; const d = now - e.cur.open; end(e, e.cur, Math.abs(d - e.drop * MS) <= SLACK, `the valve of engine ${e.n} was open for ${Math.round(d / MS)} ms. It wanted ${e.drop} ms`) } return null }
          const due = e.plan[e.k]; if (due !== undefined && now >= due - MS) { e.k++; e.cur = { due, open: now, shut: -1, st: 0 } } else r.blame(`the valve of engine ${e.n} opened at the wrong time`); return null;
        },
        caller: () => { r.spend(2); look(); return ringing()?.deck ?? null },
        reply: (_v, [x]) => { const d = int(x, 'the deck'); r.spend(20); look(); const c = ringing(); if (!c || c.deck !== d) return false; c.st = 1; r.good++; r.emit('light', { road: 20 + d }); return true },
      };
    },
    score: r => Math.round(r.world.late / Math.max(1, r.world.oiled) * 100), unit: 'microseconds late with the oil, on average',
    view: r => {
      const s = r.world, now = r.vm.now, W = 60, COL = 50 * MS, t0 = Math.floor(now / COL) - W + 9, v: number[] = [], real = (s.start + Math.floor(now / MS)), shows = real % 65536;
      for (const e of s.engines as Engine[]) { const row = new Array(W).fill(0), put = (a: number, b: number, c: number) => { for (let i = Math.max(0, Math.floor(a / COL) - t0); i <= Math.min(W - 1, Math.floor(b / COL) - t0); i++) row[i] = c }; for (let k = e.k; k < e.k + 4 && k < e.plan.length; k++) put(e.plan[k], e.plan[k] + e.drop * MS, 1); for (const p of e.log) if (p.st === 1) put(p.open, p.shut, 4); else put(p.due, p.due + e.drop * MS, 3); if (e.cur) put(e.cur.open, now, 2); v.push(...row) }
      const from = Math.max(0, s.c - 27), calls = s.C.slice(from, s.c + 1).filter((c: any) => c.at <= now);
      return [
        { kind: 'grid', label: 'One row an engine, 50 ms a box. Grey: oil is due. Yellow: open. Blue: good. Red: missed', w: W, v },
        { kind: 'cells', label: `clock() shows ${th(shows)}. These are its 16 bits. ${real > 65535 ? 'It was full, and began again at 0' : 'When all are 1, the next number is 0'}`, v: Array.from({ length: 16 }, (_, i) => shows >> (15 - i) & 1), dim: Array.from({ length: 16 }, (_, i) => i).filter(i => !(shows >> (15 - i) & 1)) },
        { kind: 'cells', label: 'Calls, by deck. Red: hung up. Marked: calling now', v: calls.map((c: any) => c.deck), bad: calls.flatMap((c: any, i: number) => c.st === 2 ? [i] : []), mark: calls.flatMap((c: any, i: number) => c.st ? [] : [i]) },
      ] as Panel[];
    },
    hints: ['Look at the rows. While one valve is open, all the other rows turn red. What is the chip doing in that time? Read the text of delay() again.',
      'You stand in a kitchen with twelve pans. Nobody waits beside one pan. You look at the clock, then at each pan, and only touch the ones that are ready. What must you write down for each pan?',
      'Remember for each engine when it is due next, and whether its valve is open. Go round all the time and never delay. Count the next time from the last time it was due, not from the moment you got there, or every round adds a little. Then think of the clock: when it shows 12 and the oil was due at 65,530, how late are you?',
      'def since(then, now):\n    return ...     # must be right even if the clock began again\n\n# last[n]: the clock when engine n was last due\n# opened[n]: the clock when its valve opened, or None\nwhile is_open():\n    now = clock()\n    for e in ENGINES:\n        n = e.number\n        if opened[n] is not None and since(opened[n], now) >= e.drop:\n            ...\n        if since(last[n], now) >= e.every:\n            last[n] = ...      # not simply now. Why?\n            ...\n    # and one look at the speaking tube'],
    card: { name: 'Non-blocking loop with software timers', plain: 'Never wait inside a task. Go round quickly, compare the clock with a note for each task, and do only what is due. Subtract times before you compare them, so that a clock that starts again does no harm.', work: 'This is the "blink without delay" pattern, and small firmware is often one such loop: a super loop. Arduino\'s millis() has 32 bits and starts again after about 49.7 days. In C, (uint32_t)(now - last) >= period stays right across that point, as long as the period is much shorter than the full circle. In Python you write % 65536 yourself. now >= next is the version that stops on day 50. Windows 95 and 98 had this fault: they could stop after 49.7 days without a restart. Tonight a look at a pin costs far more time than on a real chip.', practise: 'LeetCode 621 Task Scheduler. On a real board or a simulator: blink three lamps with three different periods and read a button, without delay().', say: 'Why is now - last >= period safe when the counter overflows, and now >= last + period is not?', twist: 'One task needs 80 ms of pure calculation. Now your loop is late again, without any delay(). How do you cut the work into pieces? And what if the pieces are still too long?' },
    found: ['Twelve engines, and not one dry bearing. Juno opens one eye. "Good," she says, and closes it. Eleven seconds later she is up again for a valve that you did not hear.', 'On the wall hangs a list of names, the last crew. Behind each name stands the same thing: "back in a minute".'],
  },
  {
    id: 'knock-knock', place: 'ridge', title: 'Knock, knock', job: 'Count every lump of coal, also while you are busy', need: [1, 1, 1], sizes: ['10 reports, clean coal', '60 reports and some stones', '300 reports, and coal without a pause'], par: 567965, words: ['Right', 'Wrong or too late', 'Still to come'],
    brief: ['Coal for the boilers falls down a long chute and knocks on an iron plate, lump after lump, by day and by night. The plate is wired to the chip. "Give it a function," says Juno. "At every knock the chip drops what it is doing, runs your function, and goes back as if nothing had happened. That is also how I sleep."',
      'When the bell rings, report how many lumps came since your last report and how heavy they were together. Every lump belongs to exactly one report. A report takes 500 ticks, and the next bell comes about 3,000 ticks after the last. A lump of 200 or more is a stone, and a stone often pulls a second one after it. Clear each stone within 6,000 ticks. That takes 400.',
      'On this chip thinking is not free. Every small step of your code takes 1 tick: read a name, add, compare, store. A knock can come between any two steps, also in the middle of a line. While your function runs, or while you hold(), one more knock can wait at the door. If two come, the second is forgotten.'],
    calls: [['is_open()', 'free', 'True until the night is over'], ['on_knock(function)', 'free', 'From now on the chip calls this function at every knock. That takes 12 ticks to go there and 10 to come back'], ['scale()', '2 ticks', 'The weight of the lump that knocked last'], ['bell()', '1 tick', 'True while somebody waits for a report'], ['report(count, weight)', '500 ticks', 'Lumps since the last report, and their weight together'], ['clear_stone()', '400 ticks', 'Take one stone out of the chute. It must be there'], ['hold()', '1 tick', 'From now on, knocks wait at the door'], ['release()', '1 tick', 'Open the door again. If a knock waited, your function runs at once'], ['sleep()', '1 tick and the wait', 'Rest until a knock or a bell comes, at most 1,000 ticks']],
    start: `# Your function counts. The main program reports, and begins again at zero.
count = 0
weight = 0

def knock():
    global count, weight
    count = count + 1
    weight = weight + scale()

on_knock(knock)
while is_open():
    if bell():
        report(count, weight)
        count = 0
        weight = 0
    else:
        sleep()
`,
    setup(r, w) {
      const N = [10, 60, 300][w], bells: number[] = [], lumps: Lump[] = [], stones: { k: number; at: number; st: number }[] = []; let t = 3000; for (let i = 0; i < N; i++) { bells.push(t); t += between(r, 2800, 3200) }
      // A stone often pulls a second one after it, close behind or about 460 ticks later. That is when a careless program is just writing down that the first one is done.
      const end = bells[N - 1] - 200; let b = 0, pull = 0; t = 400; while (t < end) { while (b < N && bells[b] + 1500 < t) b++; if (pull && t > pull - 62) t = pull; if (w || t < bells[b] - 150) { const second = t === pull, st = second || w > 0 && r.rnd() < [0, .035, .022][w]; if (second) pull = 0; else if (st && !pull && r.rnd() < .7) pull = t + (r.rnd() < .5 ? between(r, 50, 66) : between(r, 440, 480)); if (st) stones.push({ k: lumps.length, at: t, st: 0 }); lumps.push({ at: t, w: st ? between(r, HEAVY, 250) : between(r, 20, 150), line: 0, deaf: false }) } t += 62 + Math.floor(-Math.log(1 - r.rnd()) * [260, 120, 60][w]) }
      const pre = [0]; for (const l of lumps) pre.push(pre[pre.length - 1] + l.w);
      r.total = N + stones.length; r.dawn = end + 9000; const c = newChip();
      const s = r.world = { c, bells, b: 0, lumps, pre, k: 0, run: -1, stones, st: 0, pos: 0, fuzzy: false, log: [] as Span[], told: [] as { n: number; bad: boolean }[], fault: null as null | { text: string; at: number; log: Span[] }, last: 0, deaf: 0, clash: null, clashes: 0 };
      const next = () => { c.at = Math.min(lumps[s.k]?.at ?? Infinity) }; next();
      c.fire = () => { const l = lumps[s.k++]; if (c.f) { if (c.pend) { l.deaf = true; l.line = r.vm.mainLine(); s.deaf++; r.emit('strike') } else { c.pend = true; s.run = s.k - 1 } } keep(s.log, [0, l.at, l.at + 9, l.deaf] as Span, 400); next() };
      c.enter = () => { lumps[s.run].line = r.vm.mainLine() }; c.leave = from => keep(s.log, [1, from, r.vm.now] as Span, 400); watch(c, s); install(r, c);
    },
    api: r => {
      const w = () => r.world, c = (): Chip => r.world.c;
      const look = () => {
        const s = w(), now = r.vm.now; while (s.b < s.bells.length - 1 && now >= s.bells[s.b + 1]) { s.b++; lose(`bell ${s.b} rang, and no report came before the next bell`); keep(s.told, { n: 0, bad: true }, 34) }
        if (s.b === s.bells.length - 1 && now > s.bells[s.b] + 5000) { s.b++; lose('the last bell rang, and no report came') }
        while (s.st < s.stones.length && (s.stones[s.st].st || now > s.stones[s.st].at + JAM)) { const x = s.stones[s.st++]; if (!x.st) { x.st = 2; lose(`a stone fell with lump ${x.k + 1}. ${th(JAM)} ticks later it was still in the chute${s.clash ? `. Your function changed ${s.clash.name}, then line ${s.clash.line} wrote over it` : ''}`) } }
      };
      const lose = (why: string) => { r.lost++; r.blame(why); r.emit('lost', { road: r.lost % 40 }) };
      const ringing = () => { const s = w(); return s.b < s.bells.length && r.vm.now >= s.bells[s.b] };
      const busy = (n: number) => { const from = r.vm.now; pass(r, c(), n); keep(w().log, [3, from, r.vm.now] as Span, 400) };
      const judge = (n: number, sum: number) => {
        const s = w(), K = s.k, ok = (p: number) => p >= 0 && p + n <= K && s.pre[p + n] - s.pre[p] === sum, due = (() => { let k = s.pos; while (k < K && s.lumps[k].at <= s.bells[s.b] - 150) k++; return k })(), fits = (p: number) => ok(p) && p + n >= due;
        if (fits(s.pos)) { s.pos += n; s.fuzzy = false; return '' }
        if (s.fuzzy) for (let p = Math.max(0, s.pos - 3); p <= K - n; p++) if (fits(p)) { s.pos = p + n; s.fuzzy = false; return '' }
        let who = -1, why = '', to = s.pos + n; const deaf = s.lumps.slice(s.pos, K).findIndex((l: Lump) => l.deaf), line = (k: number) => `line ${s.lumps[k].line}: ${codeLine(r, s.lumps[k].line)}`;
        if (deaf >= 0) { who = s.pos + deaf; why = `Lump ${who + 1} was forgotten: two knocks at a closed door, at ${line(who)}`; to = K - 1 }
        else if (ok(s.pos)) { who = s.pos + n; why = `${due - s.pos - n} lumps that fell before the bell are missing`; to = s.pos + n }
        else { for (let p = s.pos + 1; p <= K - n && who < 0; p++) if (n && ok(p)) { who = s.pos; to = p + n; why = `${p - s.pos === 1 ? `Lump ${who + 1} was` : `${p - s.pos} lumps were`} wiped out, cutting in at ${line(who)}` }
          const sums = (m: number) => m >= 0 && s.pos + m <= K && s.pre[s.pos + m] - s.pre[s.pos] === sum; if (who < 0) if (sums(n + 1)) { who = s.pos + n; why = `Lump ${who + 1} is in the weight, not in the count. It cut in at ${line(who)}` } else if (n && s.pos + n <= K && s.pre[s.pos + n] - s.pre[s.pos + 1] === sum) { who = s.pos; why = `Lump ${who + 1} is in the count, not in the weight. It cut in at ${line(who)}` } else if (n && sums(n - 1)) { who = s.pos + n - 1; why = `Lump ${who + 1} is in the count, not in the weight. It cut in at ${line(who)}` } else { const m = Math.max(0, due - s.pos); why = `You said ${n} lumps, ${sum} heavy. It was about ${m}, ${s.pre[s.pos + m] - s.pre[s.pos]} heavy`; to = K } }
        s.pos = Math.min(K, Math.max(s.pos, to)); s.fuzzy = true; const at = who >= 0 && s.lumps[who] ? s.lumps[who].at : r.vm.now; s.fault = { text: why, at, log: s.log.filter((x: Span) => x[2] > at - 400 && x[1] < at + 400).map((x: Span) => x[0] === 0 && x[1] === at ? [0, at, x[2], true] : x) }; return `report ${s.b + 1} was wrong. ${why}`;
      };
      return {
        on_knock: (_v, [f]) => { hook(c(), f, 'on_knock'); return null },
        scale: () => { r.spend(2); const s = w(); while (c().at <= r.vm.now) c().fire(); return s.k ? s.lumps[s.k - 1].w : 0 },
        bell: () => { r.spend(1); look(); return ringing() },
        report: (_v, [a, b]) => { const n = int(a, 'the count', 0), sum = int(b, 'the weight', 0); look(); if (!ringing()) raise('ValueError', 'nobody asked for a report. Wait until bell() is True'); const s = w(), why = judge(n, sum); s.last = r.vm.now; s.b++; keep(s.told, { n, bad: !!why }, 34); if (why) lose(why); else { r.good++; r.emit('send', { road: s.b % 40, late: false }) } if (r.left > 0) busy(500); look(); return null },
        clear_stone: () => { look(); const s = w(), x = s.stones.find((x: any, i: number) => i >= s.st && !x.st && x.at <= r.vm.now); if (!x) raise('ValueError', 'there is no stone in the chute now. Was it cleared before, or was its weight read twice because your function came too late?'); x.st = 1; r.good++; r.emit('light', { road: x.k % 40 }); if (r.left > 0) busy(400); look(); return null },
        hold: () => { r.spend(1); const s = w(); if (!s.c.held) { s.c.held = true; s.from = r.vm.now } return null },
        release: () => { r.spend(1); const s = w(); if (s.c.held) { s.c.held = false; keep(s.log, [2, s.from, r.vm.now] as Span, 400) } serve(r.vm, c()); return null },
        sleep: () => { r.spend(1); look(); doze(r, c(), w().bells[w().b]); look(); return null },
      };
    },
    view: r => {
      const s = r.world, now = r.vm.now, W = 72, COL = 10, f = s.fault, t0 = (f ? f.at : Math.max(360, s.last)) - 36 * COL, g = new Array(W * 4).fill(0), log: Span[] = f ? f.log : s.log;
      for (const x of log) { if (x[2] < t0 || x[1] >= t0 + W * COL) continue; for (let i = Math.max(0, Math.floor((x[1] - t0) / COL)); i <= Math.min(W - 1, Math.floor((x[2] - t0) / COL)); i++) g[x[0] * W + i] = x[3] ? 3 : [2, 2, 1, 4][x[0]] } const st = s.stones.slice(s.st, s.st + 40).filter((x: any) => x.at <= now && !x.st);
      return [
        { kind: 'cells', label: f ? f.text : 'Lumps in each report. All of them were right so far', v: s.told.map((x: any) => x.n), bad: s.told.flatMap((x: any, i: number) => x.bad ? [i] : []) },
        { kind: 'grid', label: `Rows: knocks, your function, hold, slow work. 10 ticks a box. ${f ? 'Red: the lump that went wrong' : 'Around your last report'}`, w: W, v: g },
        { kind: 'bars', label: s.clash ? clash(s) + '. Bars: stones' : `Stones in the chute, by age. Knocks forgotten at the door: ${s.deaf}`, v: st.map((x: any) => now - x.at), max: JAM, limit: JAM, bad: st.flatMap((x: any, i: number) => now - x.at > JAM * .8 ? [i] : []) },
      ] as Panel[];
    },
    hints: ['The start reports first and sets the count to zero afterwards. The report takes 500 ticks. What happens to a lump that knocks in that time? The board shows the line of your code that it cut into.',
      'So you copy the numbers first, set them to zero at once, and then report. That is nearly always right. Look at the board when it is wrong. How many small steps are there between reading count and setting weight to zero? Does it help to write it all in one line?',
      'For those few steps, nobody may cut in. But hold() has a price: only one knock can wait at the door. So what belongs between hold() and release(), and what does not? The same question for your function: what must be done at the knock, and what can the main program do later? A stone needs 400 ticks.',
      'def knock():\n    # count, weigh, and if it is a stone, only write that down\n\nwhile is_open():\n    if bell():\n        hold()\n        ...            # copy, set to zero. Nothing slow\n        release()\n        report(...)    # the copies\n    elif stones:\n        ...            # stones changes in two places. The same trap?\n        clear_stone()\n    else:\n        sleep()'],
    card: { name: 'Interrupts and critical sections', plain: 'An interrupt can cut in between any two steps of your program. Keep its function short, and when the main program touches what they share, switch interrupts off for just those few steps.', work: 'On a small ARM chip hold() is __disable_irq() and release() is __enable_irq(). On an AVR they are cli() and sei(). In C the shared variable must also be volatile, or the compiler may keep an old copy in a register and never look again. Volatile does not make anything atomic: count++ is still a read, an addition and a write. An 8-bit chip even needs two reads for one 16-bit number, so a knock can tear a single variable in two. The other way out is what your phone does in many places: the interrupt only counts up and never resets, and the reader reads until it gets the same pair twice. Real chips have several interrupts with priorities. Tonight there is one, and it cannot cut into itself. The one place at the door is real: a chip keeps a single bit that says somebody knocked, not how often.', practise: 'LeetCode 1114 Print in Order, 1115 Print FooBar Alternately. In C, compile count++ with "gcc -O0 -S" and find the read, the addition and the write.', say: 'What does volatile promise, and what does it not promise? Give an example where volatile is there and the count is still wrong.', twist: 'The main program looks at its flag, finds nothing, and goes to sleep. The knock comes exactly between the look and the sleep. How long does it sleep now? On ARM the answer is: switch interrupts off, look, then wfi, then switch them on.' },
    found: ['Three hundred reports, and the scale in the boiler room agrees with every one. "The old counter lost one lump in a hundred," says Juno. "They blamed the coal."', 'She has a mark on the bunk for every alarm that was real. There are not many marks. She gets up every time anyway.'],
  },
  {
    id: 'one-press', place: 'office', title: 'One press', job: 'Do one thing for each press, not nine', need: [1, .97, .97], sizes: ['2 new buttons, 10 presses', '8 old buttons, 80 presses', '16 old buttons, 480 presses'], par: 26423, words: ['Understood', 'Missed', 'Still to come'],
    brief: ['A wall of brass buttons runs the harbour gates. The two new ones work. The others are forty years old, and a gate that was asked once opens and closes nine times. "It is not the people," says Juno. "Listen to the contact." Inside, a small spring hits a plate, and it jumps before it lies still.',
      'read(b) tells you whether the wire of button b has contact in this moment. After every press and every release the contact can shake for up to 12 ms. And when the big pump starts, all wires twitch at once for up to 4 ms, although nobody touched anything.',
      'Call click(b) once for each short press, within 150 ms after the finger is off. Short is less than half a second, and at least 120 ms. A finger that stays for a full second means danger: call stop(b) then, at 1,000 to 1,150 ms, while it is still down. Such a press is not a click as well. Two presses can be only 120 ms apart. Calls without a press move a gate for nothing. Juno allows 2 for every 100 presses.'],
    calls: [['is_open()', 'free', 'True until the night is over'], ['BUTTONS', 'free', 'How many buttons there are, numbered from 0'], ['clock()', 'free', 'The time in milliseconds, with one digit after the point'], ['read(b)', '1 tick', 'True if the wire of button b has contact now. Ten ticks are one millisecond'], ['click(b)', '10 ticks', 'Do what a short press asks for'], ['stop(b)', '10 ticks', 'Stop everything behind this button'], ['delay(ms)', '10 ticks for each ms', 'Do nothing for so many milliseconds']],
    start: `# It was down, and now it is up. That was one press.
down = [False] * BUTTONS
while is_open():
    for b in range(BUTTONS):
        now = read(b)
        if down[b] and not now:
            click(b)
        down[b] = now
`,
    setup(r, w) {
      const B = [2, 8, 16][w], each = [5, 10, 30][w], total = [10, 80, 480][w], P: Press[] = [], wires: number[][] = []; let end = 0;
      for (let b = 0; b < B; b++) { let t = between(r, 200, 900) * MS; const e: number[] = [];
        const shake = (at: number) => { e.push(at); if (!w) return; const stop = at + between(r, 40, 120); let x = at, n = 0; for (; ;) { const y = x + between(r, 4, 32); if (y >= stop) break; e.push(x = y); n++ } if (n % 2) e.push(Math.min(stop, x + between(r, 3, 6))) };
        for (let i = 0; i < each; i++) { const long = w > 0 && r.rnd() < .14, len = (long ? between(r, 1300, 1900) : between(r, 120, 350)) * MS; P.push({ b, at: t, up: t + len, long, st: 0 }); shake(t); shake(t + len); t += len + (w && r.rnd() < .3 ? between(r, 120, 155) : between(r, 200, [900, 2600, 1700][w])) * MS } wires.push(e); end = Math.max(end, t) }
      const pumps: number[] = []; if (w) for (let t = 700 * MS; t < end; t += between(r, 250, [0, 1500, 750][w]) * MS) pumps.push(t);
      wires.forEach((e, b) => { const mine = P.filter(p => p.b === b); for (const t of pumps) if (!mine.some(p => t > p.at - 60 && t < p.at + 60 * MS || t > p.up - 60 && t < p.up + 60 * MS)) { const a = t + between(r, 0, 10); e.push(a, a + between(r, 12, 40)) } e.sort((x, y) => x - y) });
      r.total = total; P.sort((a, b) => a.at - b.at); const per = Array.from({ length: B }, (_, b) => P.filter(p => p.b === b)); r.dawn = end + 1000 * MS;
      r.world = { B, wires, per, next: Array(B).fill(0), pumps, ghosts: 0, calls: Array(B).fill(0), log: [] as { b: number; t: number; ok: boolean }[], zoom: null, sum: 0 };
    },
    consts: r => ({ BUTTONS: r.world.B }),
    api: r => {
      const w = () => r.world, GRACE = 150 * MS, SEC = 1000 * MS, limit = (p: Press) => p.long ? p.at + SEC + GRACE : p.up + GRACE;
      const look = () => { const s = w(), now = r.vm.now; for (let b = 0; b < s.B; b++) { const q: Press[] = s.per[b]; for (; ;) { const p = q[s.next[b]]; if (!p || (!p.st && now <= limit(p))) break; s.next[b]++; if (!p.st) { p.st = 2; r.lost++; r.blame(p.long ? `button ${b} was held for a full second, and stop(${b}) did not come in time` : `button ${b} was pressed for ${Math.round((p.up - p.at) / MS)} ms, and no click(${b}) came in time`); r.emit('lost', { road: b }) } } } };
      const act = (x: Val, what: 'click' | 'stop') => {
        const s = w(), b = int(x, 'the button', 0, s.B - 1); r.spend(10); look(); const now = r.vm.now, q: Press[] = s.per[b], i = s.next[b], p = q.slice(i, i + 3).find(p => !p.st && p.long === (what === 'stop') && now >= (p.long ? p.at + SEC : p.up)); s.calls[b]++; keep(s.log, { b, t: now, ok: !!p }, 60);
        if (p) { p.st = 1; r.good++; s.sum += now - (p.long ? p.at + SEC : p.up); r.emit('send', { road: b, late: false }); if (!s.zoom || s.zoom.ok) s.zoom = { b, t: now, ok: true }; return null }
        const near = q.find(p => Math.abs(now - p.at) < 40 * MS || Math.abs(now - p.up) < 40 * MS), held = q.find(p => p.at <= now && now < p.up), done = q.find(p => p.st === 1 && p.long && now >= p.up && now < p.up + 200 * MS); s.ghosts++; s.zoom = { b, t: now, ok: false }; r.emit('strike');
        const why = what === 'stop' ? held ? `stop(${b}) came too early, after ${Math.round((now - held.at) / MS)} ms` : `stop(${b}), but no finger was down` : done ? `click(${b}) came after a stop. One press is one thing` : near ? `click(${b}) came once too often. The contact was shaking` : held ? `click(${b}) came while the finger was still down` : `click(${b}), but nobody pressed: the wire only twitched`; s.why = why; r.blame(why); return null;
      };
      return {
        clock: () => new Flt(r.vm.now / MS),
        read: (_v, [x]) => { const s = w(), b = int(x, 'the button', 0, s.B - 1); r.spend(1); look(); return closed(s.wires[b], r.vm.now) },
        click: (_v, [x]) => act(x, 'click'), stop: (_v, [x]) => act(x, 'stop'),
        delay: (_v, [x]) => { const d = num(x, 'the milliseconds'); if (d < 0) raise('ValueError', `delay() cannot wait ${d} ms. Time only goes forward`); r.spend(Math.round(Math.min(d, 1e7) * MS)); look(); return null },
      };
    },
    bad: r => r.lost + r.world.ghosts,
    judge: r => { const g = r.world.ghosts, max = Math.floor(r.total * .02); return g > max ? `${g} calls came without a press. Juno allows ${max}` : '' },
    score: r => Math.round(r.world.sum / Math.max(1, r.good) * 100), unit: 'microseconds from finger to gate, on average',
    view: r => {
      const s = r.world, now = r.vm.now, z = s.zoom, W = 60, COL = 25 * MS, t0 = Math.floor(now / COL) - W + 1, v: number[] = [];
      for (let b = 0; b < s.B; b++) for (let i = 0; i < W; i++) v.push((t0 + i) >= 0 && closed(s.wires[b], Math.min(now, (t0 + i) * COL + COL / 2)) ? 1 : 0);
      for (const x of s.log) { const i = Math.floor(x.t / COL) - t0; if (i >= 0 && i < W && v[x.b * W + i] !== 3) v[x.b * W + i] = x.ok ? 4 : 3 }
      const from = z ? z.t - 65 * MS : 0, at = (i: number) => from + i * MS;
      return [
        { kind: 'line', label: !z ? 'The wire of the last button you answered, 1 ms a step' : z.ok ? `The wire of button ${z.b} at your last call, 1 ms a step. High: contact. Blue: your call` : `${s.why}. The wire, 1 ms a step. Blue: your calls`, v: z ? Array.from({ length: 76 }, (_, i) => closed(s.wires[z.b], at(i)) ? 1 : 0) : [], v2: z ? Array.from({ length: 76 }, (_, i) => s.log.some((x: any) => x.b === z.b && x.t >= at(i) && x.t < at(i + 1)) ? .6 : 0) : [], max: 1 },
        { kind: 'grid', label: 'One row for each button, 25 ms a box. Grey: contact. Blue: a right call. Red: a call too many', w: W, v },
        { kind: 'bars', label: 'Your calls for each real press. It should be 1', v: s.per.map((q: Press[], b: number) => { const n = q.filter(p => p.st || (p.long ? p.at + 1000 * MS : p.up) <= now).length; return Math.round(10 * s.calls[b] / Math.max(1, n)) / 10 }), names: s.per.map((_: Press[], b: number) => String(b)), limit: 1, bad: s.per.flatMap((q: Press[], b: number) => s.calls[b] > 1.15 * Math.max(1, q.filter(p => p.st || p.up <= now).length) ? [b] : []) },
      ] as Panel[];
    },
    hints: ['Look at the top line, where one step is 1 ms. How often does the wire go up and down for one finger? Your loop sees every one of these.',
      'A shaking contact never lies still for long, and a finger does. How long must the wire say the same thing before you believe it? Look at the numbers in the brief: 12 ms, 4 ms, 120 ms. And measure it with the clock, not in rounds of your loop, because the rounds get longer with more buttons.',
      'Keep two things apart for each button: what the wire says, and what you believe. When the wire changes, write down the time. Only when it has stayed the same long enough does your belief change. Clicks and stops come from the belief alone. And never stand still for one button: fifteen others may be pressed in the same moment.',
      '# for each button: raw, since, state\n# state is \'up\', \'down\' or \'stopped\'\nfor b in range(BUTTONS):\n    x = read(b)\n    t = clock()\n    if x != raw[b]:\n        raw[b] = x\n        since[b] = t\n    elif t - since[b] >= ... :\n        # the wire is quiet. What does it mean in this state?\n        #   up       and contact:     ...\n        #   down     and no contact:  ...\n        #   stopped  and no contact:  ...\n    # down for a second?  ...'],
    card: { name: 'Debouncing with a state machine', plain: 'A contact bounces before it lies still. Believe a new level only when it has been stable long enough, and let the actions come from the change of your belief, not from the wire.', work: 'Every keyboard, door switch and lift button has this in its firmware. Typical switches bounce for a few milliseconds, bad ones for 20 or more, so 10 to 30 ms is a usual time. You pay for it with delay: a longer wait is safer and feels slower. Waiting only after the first edge is quicker, but then a single spike counts as a press. The same idea keeps other things calm: an alert that must hold for five minutes, a health check that must fail three times, a search box that waits until you stop typing. In hardware a resistor, a capacitor and a Schmitt trigger do the job. If a button raises an interrupt, nine edges are nine interrupts: let it only wake the chip, and then look at the pin with a timer.', practise: 'LeetCode 2627 Debounce. Then write the same rule in C for all 8 pins of one port at once, with only & | ^ and ~ (look up "vertical counters").', say: 'Your debounced button feels slow to the user. How do you react at once to the press and still not count the bounce?', twist: 'A rotary knob has two contacts, and the order in which they close tells the direction. Both bounce. Can you decode it without any waiting time, only with a table of allowed steps?' },
    found: ['The west gate opens once. Down on the quay a fisherman, who has always pressed and then run, stands still and looks at his hand.', 'Behind the wall somebody had stuffed a folded newspaper between spring and plate. "First version," says Juno.'],
  },
  {
    id: 'round-and-round', place: 'network', title: 'Round and round', job: 'Lose no letter while the slow board turns', need: [1, .98, .98], sizes: ['6 messages with long pauses', '80 messages, some close together', '260 messages, often without a pause'], par: 1489248, words: ['Shown right', 'Broken or lost', 'Still to come'],
    brief: ['Every ship in the harbour talks over one wire, letter by letter. The letters end up on the big board above the quay, where wooden plates turn over, one after another. The board is slow. The wire is not.',
      'A message ends with the letter \'\\n\' and is never longer than 40 letters. Show every message, whole and in the right order, without the \'\\n\'. The wire has room for one single letter. When the next one comes and you have not taken it, the old one is gone. The chip can call your function for each letter, as it did for the coal: any step of your code costs 1 tick, and the function may cut in after any step.',
      'This chip has no spare memory. A list keeps the length it was born with, such as [None] * 64: append() and pop() do not work here, and the same is true for a dict, a set or a deque. All of them together may hold 80 things, and each letter counts as one. The text you are building may have 48 more. When there is too much, you can ask the ships to stop. After stop_line() up to 10 more letters are still on their way.'],
    calls: [['is_open()', 'free', 'True until the night is over'], ['ready()', '1 tick', 'True if a new letter lies on the wire'], ['letter()', '2 ticks', 'Take the letter from the wire'], ['on_letter(function)', 'free', 'From now on the chip calls this function for each new letter. That takes 12 ticks to go there and 10 to come back'], ['show(text)', '150 ticks for each letter', 'Turn the plates of the big board. Your function can still cut in'], ['stop_line()', '2 ticks', 'Ask the ships to stop. Up to 10 more letters arrive'], ['go_line()', '2 ticks', 'Let them go on. If they stood still, they need 3,000 ticks to begin'], ['hold()', '1 tick', 'From now on, a new letter waits at the door. There is room for one'], ['release()', '1 tick', 'Open the door again'], ['sleep()', '1 tick and the wait', 'Rest until your function has run, at most 1,000 ticks']],
    start: `# Take a letter, add it to the text, show the text when it is complete.
text = ''
while is_open():
    if ready():
        c = letter()
        if c == '\\n':
            show(text)
            text = ''
        else:
            text = text + c
`,
    setup(r, w) {
      const N = [6, 80, 260][w], msgs: string[] = [], at: number[] = [], bytes: string[] = [], ends: number[] = [], pace: number[] = []; let t = 1500, flood = 0, work = 0;
      for (let i = 0; i < N; i++) {
        const p = PLACES[between(r, 0, 4)]; let m = `${SHIPS[between(r, 0, 5)]} ${between(r, 2, 99)} ${DOES[between(r, 0, 4)]} ${p}${/^THE/.test(p) ? '' : ' ' + between(r, 1, 30)}`; m = m.slice(0, 40); msgs.push(m);
        if (!flood) { flood = w ? between(r, [0, 3, 30][w], [0, 8, 60][w]) : 1; if (i) t = Math.max(t, work) + [2500, 4000, 6000][w] } flood--;
        const g = [420, 230, 160][w]; at.push(t); for (const ch of m + '\n') { bytes.push(ch); pace.push(g) } ends.push(bytes.length); t += (m.length + 1) * g; work = Math.max(work, t) + m.length * 150 + 60 * m.length;
      }
      const c = newChip(), s = r.world = { c, msgs, at, bytes, ends, pace, i: 0, m: 0, reg: null as string | null, stop: -1, still: false, over: 0, taken: 0, e: 0, hist: [] as number[], next: 0, len: new WeakMap<object, number>(), ring: null as null | List, was: [] as Val[], wrote: -1, plan: (_: number) => { }, diff: null as null | { got: string; want: string }, quiet: 0, clash: null as null | { name: string; line: number }, clashes: 0 };
      const plan = (from: number) => { c.at = s.still || s.i >= bytes.length ? Infinity : Math.max(from, s.i === (s.m ? ends[s.m - 1] : 0) ? at[s.m] : 0) }; s.plan = plan; plan(0);
      c.fire = () => { const now = c.at; if (s.reg !== null) { s.over++; r.blame(`a new letter came, and the letter ${JSON.stringify(s.reg)} before it had not been taken from the wire`); r.emit('strike') } s.reg = bytes[s.i++]; s.quiet = now; if (s.i === ends[s.m]) s.m++; if (s.stop > 0 && --s.stop === 0) s.still = true; if (c.f) c.pend = true; plan(now + pace[s.i - 1]) };
      watch(c, s, x => r.blame(`your function changed ${x}, and then this line wrote over it`));
      r.total = N; r.dawn = Math.round(Math.max(t, work) * [1.3, 1.35, 1.35][w] + 40000); install(r, c);
    },
    api: r => {
      const w = () => r.world, c = (): Chip => r.world.c;
      const look = () => { const s = w(), now = r.vm.now; while (now >= s.next) { keep(s.hist, waiting(s), 70); s.next += Math.ceil(r.dawn / 400) } if (s.i >= s.bytes.length && now > s.quiet + 40000 && s.e < s.msgs.length) { const n = s.msgs.length - s.e; s.e = s.msgs.length; r.lost += n; r.blame(`the wire has been quiet for a long time, and ${n} message${n === 1 ? ' was' : 's were'} never shown`) } };
      const memory = (vm: VM) => {
        const s = w(), { out, text, sum } = holds(vm, c().f); let best: List | null = null; if (text > 48) raise('MemoryError', `a text of ${text} letters is too long for this chip. 48 is the most`);
        for (const x of out) { const n = 'a' in x ? x.a.length : x.m.size, was = s.len.get(x); if (was === undefined) s.len.set(x, n); else if (was !== n) raise('MemoryError', `a ${typeName(x)} with ${was} places has ${n} now. This chip has no spare memory, so nothing can grow or shrink. Make it once, such as [None] * 64`); if (x instanceof List && n >= 8 && (!best || n > best.a.length)) best = x }
        if (sum > ROOM) raise('MemoryError', `your program keeps ${sum > 999 ? 'more than 999' : sum} things at the same time, and every letter counts as one. This chip has room for ${ROOM}`); return best;
      };
      return {
        on_letter: (_v, [f]) => { hook(c(), f, 'on_letter'); if (w().reg !== null) c().pend = true; return null },
        ready: () => { r.spend(1); look(); return w().reg !== null },
        letter: vm => {
          const s = w(); r.spend(2); look(); const x = s.reg; if (x === null) raise('RuntimeError', 'there is no new letter on the wire. Ask ready() first'); s.reg = null; s.taken = s.i; const q = memory(vm); // where the last letter was put
          if (q) { if (s.ring !== q) { s.ring = q; s.was = q.a.slice() } else for (let i = 0; i < q.a.length; i++) if (q.a[i] !== s.was[i]) { s.was[i] = q.a[i]; s.wrote = i } } return x;
        },
        show: (_v, [x]) => {
          const s = w(); if (typeof x !== 'string') raise('TypeError', `show() needs a text, not ${typeName(x)}`); look(); if (!x) { pass(r, c(), 150); return null }
          const k = s.msgs.slice(s.e, s.e + 12).indexOf(x), can = s.e < s.msgs.length && s.ends[s.e + Math.max(0, k)] <= s.i;
          if (k >= 0 && can) { if (k) { r.lost += k; s.diff = { got: '', want: s.msgs[s.e] }; r.blame(`message ${s.e + 1} was never shown: ${s.msgs[s.e]}`) } s.e += k + 1; r.good++; r.emit('send', { road: s.e % 40, late: false }) }
          else { const want = s.msgs[s.e] ?? ''; s.diff = { got: x, want }; if (s.e < s.msgs.length) { s.e++; r.lost++ } r.blame(`the board said ${JSON.stringify(x.slice(0, 40))}. The ship said "${want}"`); r.emit('lost', { road: s.e % 40 }) }
          if (r.left > 0) pass(r, c(), Math.min(x.length, 100) * 150); look(); return null;
        },
        stop_line: () => { r.spend(2); const s = w(); if (s.stop < 0) s.stop = between(r, 6, 10); return null },
        go_line: () => { r.spend(2); const s = w(); s.stop = -1; if (s.still) { s.still = false; s.plan(r.vm.now + 3000) } return null },
        hold: () => { r.spend(1); c().held = true; return null },
        release: () => { r.spend(1); c().held = false; serve(r.vm, c()); return null },
        sleep: () => { r.spend(1); look(); doze(r, c()); look(); return null },
      };
    },
    view: r => {
      const s = r.world, q: Val[] = s.ring ? s.ring.a : [], d = s.diff, cell = (x: Val) => x === null || x === undefined ? null : typeof x === 'string' ? x === '\n' ? '↵' : x === ' ' ? '·' : x.slice(0, 3) : typeof x === 'number' ? x : '?', got = d ? (d.got || ' ').slice(0, 44) : '', off = d ? [...got].findIndex((x, i) => x !== d.want[i]) : -1;
      return [
        { kind: 'line', label: `Letters waiting for the board. ${s.over} were lost on the wire. Your function takes ${Math.round(100 * s.c.used / Math.max(1, r.vm.now))}% of the time`, v: s.hist.slice(), limit: q.length || ROOM, max: 100 },
        { kind: 'cells', label: q.length ? `Your list in memory. ↵ ends a message. Marked: the place written last${s.still ? '. The ships stand still' : ''}` : `One letter lies on the wire. ${s.i} of ${s.bytes.length} letters have come`, v: q.length ? q.slice(0, 80).map(cell) : [cell(s.reg)], mark: q.length && s.wrote >= 0 ? [s.wrote] : [] },
        { kind: 'cells', label: s.clash ? clash(s) : d ? d.got ? `Shown wrong. Red: where it breaks. The ship said: ${d.want}` : `This message was never shown: ${d.want}` : 'Every message was right so far', v: d && d.got ? [...got].map(cell) : [], bad: off >= 0 ? [off] : [] },
      ] as Panel[];
    },
    hints: ['While the board turns, your program stands in show() and the wire has room for one letter. How many letters come in 3,000 ticks? The board shows how many were lost on the wire.',
      'Let the chip call a function for each letter. It cannot show anything, there is no time. It can only put the letter down somewhere, for later. But a list here cannot grow. What do you do when you reach the last place, and the first places are already read?',
      'One hand writes, one hand reads, and both go round in a circle. Each of them has its own place number, and only its owner changes it. A shared counter that both change is the trap from the coal. Then look at the line on the board: in a long rush, the reader falls behind. When must you say stop, if ten letters are still on their way?',
      'buf = [None] * 64\nhead = 0      # next place to write. Only take() changes it\ntail = 0      # next place to read. Only the main program changes it\n\ndef take():\n    ...       # put letter() at head, move head on, round the end\n    # nearly full?  stop_line()\n\non_letter(take)\ntext = \'\'\nwhile is_open():\n    if head == tail:\n        sleep()\n        continue\n    ...       # read at tail, move tail on\n    # nearly empty again?  go_line()\n    # a whole message?  show it'],
    card: { name: 'Ring buffer with flow control', plain: 'A fixed list used as a circle, between a fast writer and a slow reader. Each side moves only its own index, so they need no lock. When it is nearly full, tell the sender to stop, early enough for what is still on its way.', work: 'Every serial port driver has one, and so do network cards, sound cards and log pipelines. stop and go are the RTS and CTS wires of a serial port, or the XOFF and XON letters. The two marks, stop high and go low, are called watermarks. Full and empty look the same when head equals tail, so one place stays free, or the indexes run on and are only cut when you use them. With a size like 64 the cut is one step: i & 63. When letters come even faster, one interrupt for each letter takes the whole chip. Then a small helper, the DMA, writes the letters into your ring by itself and interrupts you when it is half full and when it is full. In C the indexes must be volatile. Between two processor cores that is not enough: there you need atomics with acquire and release.', practise: 'LeetCode 622 Design Circular Queue, 641 Design Circular Deque.', say: 'Your ring has 64 places and one writer and one reader. Why is no lock needed? What changes when a second writer comes?', twist: 'The reader wants whole blocks, not single letters. At the end of the list a block is cut in two. How do you give it to the reader without copying? Linux and some audio programs map the same memory twice, side by side.' },
    found: ['The big board turns without a mistake for the first time in years. On the quay, people stop and read it aloud to each other.', 'Between two ships the wire carries one line that no ship has sent. It says only: STILL HERE. Juno shrugs. "That is the chip," she says. "Somebody taught it to say that when it has nothing to do."'],
  },
];
