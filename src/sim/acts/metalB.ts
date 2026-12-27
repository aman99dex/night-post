import { Dict, Halt, List, Tuple, VM, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { Flt, Host, gap, int, num, shuffle } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const some = (n: number, f: (i: number) => any) => Array.from({ length: n }, (_, i) => i).filter(f);
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
/** What survives a restart is a copy, so later changes to a list do not reach it. n counts the values. */
const copy = (x: Val, f: string, deep = 0): { v: Val; n: number } => {
  if (deep > 6) raise('ValueError', 'these lists are nested too deep to be noted'); if (x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt) return { v: x, n: 1 }; if (typeof x === 'string') return { v: x, n: Math.max(1, Math.ceil(x.length / 8)) };
  if (x instanceof List || x instanceof Tuple) { const a = x.a.map(y => copy(y, f, deep + 1)), v = a.map(y => y.v); return { v: x instanceof List ? new List(v) : new Tuple(v), n: a.reduce((n, y) => n + y.n, 0) } }
  if (x instanceof Dict) { const d = new Dict(); let n = 0; for (const [k, [a, b]] of x.m) { if (a !== null && typeof a === 'object' && !(a instanceof Tuple)) raise('TypeError', 'only numbers, texts and tuples can be the keys of a noted dict'); const c = copy(b, f, deep + 1); d.m.set(k, [a, c.v]); n += c.n + 1 } return { v: d, n } }
  return raise('TypeError', `${f}() can store numbers, texts, lists, tuples and dicts, not ${typeName(x)}`);
};
/** Thrown when the machine starts again by itself. Made once, because a new error is slow and this happens thousands of times. */
const RESTART = new Halt('strike');
const label = (x: Val, f: string) => typeof x === 'string' && x.length > 0 && x.length <= 32 ? x : raise(typeof x === 'string' ? 'ValueError' : 'TypeError', `${f}() needs a short name in quotes${typeof x === 'string' ? ', 1 to 32 letters' : `, not ${typeName(x ?? null)}`}`);

// ---- two-lines: a bus where anybody can pull the data line down, and nobody can push it up ----
type Gauge = { h: Host; n: number; two: boolean; addr: number; dead: boolean; until: number; reg: number; sent: number[][] };
/** Who drives the data line: a gauge g with these bits left to show. Empty: it is listening for our yes or no. */
type Talk = { g: Gauge; bytes: number[]; i: number; bits: number[] };
const bitsOf = (b: number) => [7, 6, 5, 4, 3, 2, 1, 0].map(k => b >> k & 1);
const DEAF = 3000;

// ---- who-goes-first ----
type Step = [k: 'run' | 'take' | 'give', x: number];
type Task = { h: Host; steps: Step[]; plan: Step[]; pc: number; left: number; every: number; next: number; rel: number; due: number; on: boolean; owed: number; missed: boolean; worst: number; why: string };

// ---- new-heart ----
type Kind = 'good' | 'sick' | 'false' | 'broken' | 'old';
type Heart = { h: Host; v: number; kind: Kind; pages: number[]; check: number; at: number; due: number; dies: number; s: number; well: boolean; ran: boolean };
const WIPED = 0xffffff, sumUp = (a: number[]) => a.reduce((h, x) => (h * 31 + x) % 1000003, 7);

export const metalB: Night[] = [
  {
    id: 'two-lines', title: 'Two lines', job: 'Read every gauge, and get the line back when it hangs', place: 'network', need: [1, .98, .98], sizes: ['20 questions', '200 questions, sparks', '900 questions, everything'], par: 541820, words: ['Told right', 'Wrong or late', 'In the tray'],
    brief: ['The gauges of the engine room hang on wires, and the wires are older than the engines. "Some have a line of their own and shout," says Juno. "The rest share two lines and have to be polite." People ask for the pressure of a gauge, and you have 25,000 µs to tell it.', 'The two shared lines work like a bell rope: anybody can pull them down, and they go up only when nobody pulls. A gauge that talks puts one bit on the data line and holds it until the next beat of the clock line. Three bytes come back: high, low, and a check byte, which is the last 8 bits of high + low. Where nobody talks, you read 255.', 'When the big engine starts, the lamps go dim and your program starts again from its first line, wherever it was. At such a start the own lines of the other gauges are all down, and down means pulled. The gauges have their own battery and remember what they were doing. Sparks can hide a few beats from a gauge, or change a bit on the way. A gauge that is measuring is deaf for up to 3,000 µs. A gauge with a cut cable is deaf for ever: tell(job, None). Of 100 answers, 2 may be wrong or late.'],
    calls: [
      ['is_open()', 'free', 'True while questions are still coming or waiting'], ['wait()', '1 µs', 'Sleep until there is a question in the tray'], ['waiting()', '1 µs', 'How many questions lie in the tray'], ['take()', '2 µs', 'Pick up the oldest question. job.gauge has .number, .lines (2 or 4) and .address'],
      ['clock()', 'free', 'The time now, in µs'], ['pause(time)', 'the time', 'Do nothing for this many µs'],
      ['start()', '10 µs', 'Two lines: call all gauges to attention. Raises OSError when the data line is held low'],
      ['write(byte)', '90 µs', 'Two lines: send 8 bits. True if a gauge says yes by pulling the data line low for one beat'],
      ['read(more)', '90 µs', 'Two lines: get the next byte. Pass True to ask for one more after it, False if it is the last'],
      ['stop()', '10 µs', 'Two lines: end the talk. It needs a data line that can go up'],
      ['data()', '1 µs', 'The level of the data line right now, 0 or 1'], ['pulse()', '10 µs', 'Give one beat on the clock line and leave the data line free'],
      ['select(address)', '2 µs', 'Four lines: pull the own line of this gauge down, so that it listens and talks'], ['swap(byte)', '8 µs', 'Four lines: send 8 bits and get 8 bits back in the same beats'], ['release(address)', '2 µs', 'Four lines: let the own line of this gauge go. The addresses here are 0 to 15'],
      ['tell(job, value)', '5 µs', 'Answer a question with the number, or with None if the gauge is dead'],
    ],
    start: `# Two lines: say an address, and then listen.
def read_two(gauge):
    start()
    write(gauge.address * 2)        # last bit 0: I will write
    write(1)                        # I want number 1, the pressure
    start()
    write(gauge.address * 2 + 1)    # last bit 1: now you talk
    high = read(True)
    low = read(True)
    check = read(False)
    stop()
    return high * 256 + low

# Four lines: every gauge has a line of its own.
def read_four(gauge):
    select(gauge.address)
    swap(1)
    high = swap(0)
    low = swap(0)
    check = swap(0)
    release(gauge.address)
    return high * 256 + low

while is_open():
    wait()
    job = take()
    if job.gauge.lines == 2:
        tell(job, read_two(job.gauge))
    else:
        tell(job, read_four(job.gauge))
`,
    setup(r, w) {
      const G = [6, 10, 16][w], N = [20, 200, 900][w], dead = [0, 1, 3][w], addrs = new Set<number>(); while (addrs.size < G) addrs.add(9 + Math.floor(r.rnd() * 100));
      const A = [...addrs], ill = new Set(shuffle(Array.from({ length: G }, (_, i) => i), r.rnd).slice(0, dead)); if (w) ill.add(Math.floor(r.rnd() * G / 2) * 2); while (ill.size > dead) ill.delete([...ill][0]);
      const gs: Gauge[] = Array.from({ length: G }, (_, i) => { const two = i % 2 === 0, addr = two ? A[i] : (i - 1) / 2; return { h: new Host('gauge', { number: i + 1, lines: two ? 2 : 4, address: addr }), n: i + 1, two, addr, dead: ill.has(i), until: 0, reg: 0, sent: [] } });
      let t = 200; for (let i = 0; i < N; i++) { const g = gs[Math.floor(r.rnd() * G)], l: any = r.letter(t, t + 25000, g.n, { gauge: g.h }, 'job'); l.g = g; l.busy = w && r.rnd() < [0, .2, .3][w] ? 400 + Math.floor(r.rnd() * (DEAF - 1000)) : 0; t += 1 + gap(r, [2600, 3000, 2800][w]) }
      const k = [0, 5, 22][w]; r.world = { w, gs, on: false, want: 'none', g: null, talk: null as Talk | null, sel: new Set<number>(), at: new Map<Gauge, { i: number; out: number[] }>(), dips: Array.from({ length: k }, (_, i) => t * (i + .1 + r.rnd() * .8) / k), log: [] as number[][], bytes: [] as [string, number][], told: [] as [string, boolean][], hung: 0, spark: [0, .03, .04][w] };
      r.dawn = Math.round(t * 1.25 + 60000);
    },
    api: r => {
      const w = () => r.world, byte = (x: Val) => int(x, 'a byte', 0, 255);
      const line = () => { const t = w().talk as Talk | null; return t && t.bits.length ? t.bits[0] : 1 };
      /** One beat on the board: the level of the data line, who holds it, and whether the clock line moved. */
      const beat = (d: number, who: number, c = 1) => keep(w().log, [d, who, c], 60);
      const latch = (g: Gauge) => { const v = Math.floor(r.rnd() * 60000), hi = v >> 8, lo = v & 255; keep(g.sent, [r.vm.now, v], 8); return [hi, lo, (hi + lo) & 255] };
      const deaf = (g: Gauge) => { const l: any = r.L.find((x: any) => x.state === 'hand' && x.g === g && x.busy); if (l) { g.until = r.vm.now + l.busy; l.busy = 0 } return g.dead || r.vm.now < g.until };
      /** Lamps go dim for a moment: the machine restarts in the middle of this byte. */
      const dip = (n: number) => { const s = w(); if (r.left > 0 && s.dips.length && r.vm.now >= s.dips[0] && r.rnd() < .35) { s.dips.shift(); return Math.floor(r.rnd() * n) } return -1 };
      const fall = () => { r.vm.sleep(300); r.strike() };
      const move = (t: Talk) => { t.bits.shift() };
      const load = (t: Talk) => { t.i++; t.bits = bitsOf(t.bytes[t.i] ?? 255) };
      return {
        clock: () => r.vm.now,
        pause: (_v, [x]) => { rest(r, r.vm.now + Math.max(0, Math.min(1e7, num(x, 'the time')))); return null },
        start: () => { const s = w(); r.spend(10); if (!line()) { beat(0, 3, 0); s.hung++; raise('OSError', 'the bus is busy: something holds the data line low') } beat(0, 1, 0); s.talk = null; s.on = true; s.want = 'address'; s.g = null; return null },
        stop: () => { const s = w(); r.spend(10); if (!line()) { beat(0, 3, 0); return null } beat(1, 1, 0); s.talk = null; s.on = false; s.g = null; return null },
        data: () => { r.spend(1); return line() },
        pulse: () => { const s = w(), t = s.talk as Talk | null; r.spend(10); beat(line(), t?.bits.length ? 2 : 1); if (t) { if (t.bits.length) move(t); else s.talk = null } return null },
        write: (_v, [x]) => {
          const s = w(), b = byte(x); if (!s.on) raise('RuntimeError', 'call start() before write()'); const f = dip(9), g: Gauge | null = s.want === 'address' ? s.gs.find((q: Gauge) => q.two && q.addr === b >> 1) ?? null : s.g, talking = s.talk !== null;
          const yes = !!g && !talking && !deaf(g); for (let i = 0; i < 8; i++) { if (i === f) fall(); r.spend(10); beat(bitsOf(b)[i], 1) } if (f === 8 && yes) { s.talk = { g: g!, bytes: [], i: 0, bits: [0] }; fall() }
          r.spend(10); beat(yes ? 0 : 1, yes ? 2 : 1); keep(s.bytes, [String(b), yes ? 0 : 2], 18); s.g = yes ? g : null;
          if (yes) { if (s.want === 'address') { if (b & 1) { const out = g!.reg === 1 ? latch(g!) : [255, 255, 255]; s.talk = { g: g!, bytes: out, i: -1, bits: [] }; load(s.talk) } else s.want = 'number' } else if (s.want === 'number') { g!.reg = b; s.want = 'more' } } return yes;
        },
        read: (vm, [m]) => {
          const s = w(), more = vm.truth(m === undefined ? null : m); if (!s.on) raise('RuntimeError', 'call start() before read()'); const f = dip(8), t = s.talk as Talk | null, miss = t && r.rnd() < s.spark ? Math.floor(r.rnd() * 6) : -9, n = 2 + Math.floor(r.rnd() * 4); let b = 0;
          for (let i = 0; i < 9; i++) {
            if (i === f) fall(); const deafBeat = i >= miss && i < miss + n, d = i < 8 || line() === 0 ? line() : more ? 0 : 1; r.spend(10); beat(d, i < 8 && t?.bits.length ? 2 : 1); if (i < 8) b = b * 2 + d; if (deafBeat || s.talk !== t || !t) continue;
            if (t.bits.length) move(t); else if (d === 0) load(t); else s.talk = null;
          }
          keep(s.bytes, [String(b), t ? 1 : 2], 18); return b;
        },
        select: (_v, [x]) => { const a = int(x, 'the address', 0, 15); r.spend(2); w().sel.add(a); return null },
        release: (_v, [x]) => { const a = int(x, 'the address', 0, 15), s = w(); r.spend(2); s.sel.delete(a); for (const g of s.gs) if (!g.two && g.addr === a) s.at.delete(g); return null },
        swap: (_v, [x]) => {
          const s = w(), b = byte(x), on: Gauge[] = s.gs.filter((g: Gauge) => !g.two && s.sel.has(g.addr) && !deaf(g)); if (dip(8) >= 0) { r.spend(4); fall() } r.spend(8); let out = 255;
          for (const g of on) { const q = s.at.get(g); if (!q) s.at.set(g, { i: 0, out: b === 1 ? latch(g) : [255, 255, 255] }); else out &= q.out[q.i++ % 3] } // like many real chips it goes round and gives the same three bytes again
          if (on.length > 1) r.blame(`gauges ${on.map(g => g.n).join(', ')} talked at the same time, because all of them were pulled`); if (on.length && r.rnd() < s.spark * .6) out ^= 1 << Math.floor(r.rnd() * 8); keep(s.bytes, [String(out), on.length === 1 ? 1 : 2], 18); return out;
        },
        tell: (_v, [h, x]) => {
          const l: any = r.held(h, 'tell'), v = x === null ? null : typeof x === 'number' ? x : num(x === undefined ? undefined : x, 'the value'), g: Gauge = l.g; r.spend(5); const ok = v === null ? g.dead : g.sent.some(q => q[0] >= l.at && q[1] === v), n = l.h.at.id; keep(w().told, [v === null ? 'none' : String(v), ok && r.vm.now <= l.due], 20);
          if (ok) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(v === null && g.two && !line() ? `question ${n} got no number. Gauge ${w().talk.g.n} held the data line low, and nobody could start a new talk` : v === null ? `gauge ${g.n} was called dead in question ${n}, but it was only busy or cut off` : g.dead ? `question ${n} got the number ${v}, but gauge ${g.n} is dead and nobody spoke` : `question ${n} got the number ${v}, but gauge ${g.n} never sent that`); r.emit('lost', { road: l.road }) } return null;
        },
      };
    },
    reboot: r => { const s = r.world; s.on = false; s.g = null; for (const g of s.gs) if (!g.two) s.sel.add(g.addr) } /* a pin that starts again is low, and low means selected */,
    view: r => {
      const s = r.world, L = s.log as number[][], W = 60, v = Array(W * 4).fill(0), o = W - L.length; L.forEach(([d, who, c], i) => { v[(d ? 0 : W) + o + i] = who; if (c) v[W * 3 + o + i] = 1 });
      const low = s.talk && s.talk.bits.length && s.talk.bits[0] === 0;
      return [
        { kind: 'grid', label: `The data line, high or low, and the clock below. Yellow: a gauge talks. Red: ${low ? 'held low now' : 'no start'}`, w: W, v },
        { kind: 'cells', label: `Last bytes. Marked: from a gauge. Red: nobody, or several. Pulled now: ${s.gs.filter((g: Gauge) => !g.two && s.sel.has(g.addr)).map((g: Gauge) => g.n).join(' ') || 'none'}`, v: s.bytes.map((x: any) => x[0]), mark: some(s.bytes.length, i => s.bytes[i][1] === 1), bad: some(s.bytes.length, i => s.bytes[i][1] === 2) },
        { kind: 'cells', label: `What you told, newest last. Red: wrong or late. The line was blocked ${s.hung} times`, v: s.told.map((x: any) => x[0]), bad: some(s.told.length, i => !s.told[i][1]) },
      ];
    },
    hints: ['Look at the red marks on the data line, and at what your program did just before. The first wave was quiet. The lamps go dim, sparks fly, gauges are deaf: which of them came first?', 'The data line is down, and it is not you who pulls it. So who does, and what is that gauge waiting for? Why does stop() not help, and why does waiting not help either?', 'A gauge that was cut off in the middle of a byte still wants the rest of its beats. How many can that be at most? And after a restart, which gauges of the other kind are still pulled? After that, three small rules: believe no number that does not fit its check byte, ask a deaf gauge again for a little longer than it may be deaf, and then stop asking.', '# after a restart: let every own line go\n\ndef ask(gauge):\n    # three bytes, or None if nobody said yes\n    # OSError from start()?  free the line, then None\n\ndef free_the_line():\n    # while data() is ... : one more pulse()\n    # then stop()\n\ndef value_of(gauge):\n    end = clock() + ...       # longer than a gauge may be deaf\n    while clock() < end:\n        # ask, look at the check byte, or pause a little\n    return None'],
    card: { name: 'I2C and SPI: acknowledge, bus recovery, checksums, retries with an end', plain: 'On two shared lines every device can hold the line down. If one was cut off in the middle of a byte, give it up to nine clock beats, and it lets go.', work: 'I2C runs between the chips on nearly every circuit board: temperature sensors, batteries, small screens. The master restarts, the sensor does not, and the line stays low: this is the classic bug that goes away when you pull the plug. The I2C specification itself gives the cure of nine clock pulses. In C you meet it as HAL_BUSY from HAL_I2C_Master_Transmit. SPI has four lines: clock, data out, data in, and one select line for each chip. It is faster and cannot hang like this, because letting go of the select line resets the talk, but no chip ever says yes, so a missing one looks like a row of 255. And if two are selected, they talk at once. That happens at the start on many boards, before the program has set its pins: put a resistor on each select line that pulls it up, and let every device go before you talk to the first one. The simple sum of tonight is weaker than the CRC that real sensors send. Real gauges may also hold the clock line to ask for time, and both lines need a resistor that pulls them up.', practise: 'With any small board and one I2C sensor: write a bus scan that tries every address from 8 to 119 and prints who says yes. Then press reset during a read, again and again, until it hangs.', say: 'A sensor works for weeks, and then every read fails until somebody pulls the plug. A restart of the processor does not help. What happened, and what do you add to the driver?', twist: 'Two gauges came from the factory with the same address. What can you do, with and without more parts?' },
    found: ['All needles in the engine room move at once, like a field of grass. One gauge is on no list. It shows the height of the tide outside, and it is right.', 'Juno has tied a small paper label to the data line. "Pull if you must. Then let go."'],
  },
  {
    id: 'who-goes-first', title: 'Who goes first', job: 'Decide which task runs, so that none is late', place: 'office', need: [1, 1, 1], sizes: ['3 tasks', '6 tasks, 2 keys', '8 tasks, 3 keys'], par: 47, words: ['In time', 'Late', 'Still to do'],
    brief: ['One machine runs all the small jobs of the engine room, and it can do only one thing at a time. Each task wakes up again and again, .every so many µs, and must be done before it wakes the next time. Tonight you write the part that decides who runs.', 'On the wall hangs a list. "The owners wrote that," says Juno, "in the order of how loud they are." You do not have to follow it. No task may be late, not once.', 'Some tasks share a thing: the pipe, the card, the book. Each has one key. A task that wants a key which is taken is stuck until the key comes back. When any task wakes up, run() stops at once, in the middle of whatever it was doing, and you decide again. A task that is stopped keeps its keys.'],
    calls: [
      ['is_open()', 'free', 'True while there is still work tonight'], ['clock()', 'free', 'The time now, in µs'],
      ['TASKS', 'free', 'All tasks, in the order of the list on the wall. Each has .name, .rank (its place on the wall), .every, .due, .state (\'asleep\', \'ready\' or \'stuck\'), .wants (the key it is stuck on, or None) and .keys (the keys it uses)'],
      ['key.holder', 'part of a task', 'The task that has this key now, or None. A key also has .name'],
      ['run(task)', '2 µs, 20 for a change, and the work', 'Let this task work until something happens. Returns \'woke\' (another task woke up), \'stuck\' (it wants a key that is taken), \'gave\' (it gave back a key) or \'done\''],
      ['idle()', '1 µs and the wait', 'Nobody works until the next task wakes up'],
    ],
    start: `# The task that stands highest on the wall goes first.
while is_open():
    best = None
    for task in TASKS:
        if task.state == 'ready':
            if best is None or task.rank < best.rank:
                best = task
    if best:
        run(best)
    else:
        idle()
`,
    unit: 'percent of its time, for the closest task', score: r => Math.round(Math.max(...r.world.ts.map((t: Task) => t.worst)) * 100),
    setup(r, w) {
      // name, every, steps. In the order of the wall. The work changes from round to round, but never above these numbers.
      const many = (n: number, ...a: Step[]): Step[] => Array.from({ length: n }, () => a).flat(), T: [string, number, Step[]][][] = [[
        ['valve', 5000, [['run', 300], ['take', 0], ['run', 400], ['give', 0]]], ['pump', 10000, [['run', 1500]]], ['log', 40000, [['take', 0], ['run', 700], ['give', 0], ['run', 3000]]],
      ], [
        ['valve', 5000, [['run', 300], ['take', 0], ['run', 400], ['give', 0], ['run', 100]]], ['heater', 20000, [['run', 2800]]], ['lamps', 40000, [['run', 1000], ['take', 1], ['run', 1000], ['give', 1], ['run', 3500]]],
        ['log', 80000, [...many(3, ['take', 0], ['run', 900], ['give', 0], ['run', 200]), ['take', 1], ['run', 5200], ['give', 1], ['run', 1000]]], ['pump', 10000, [['run', 1500]]], ['spark', 4000, [['run', 500]]],
      ], [
        ['valve', 5000, [['run', 250], ['take', 0], ['run', 350], ['give', 0], ['run', 100]]], ['heater', 40000, [['run', 400], ['take', 0], ['run', 200], ['take', 2], ['run', 300], ['give', 2], ['run', 100], ['give', 0], ['run', 1200]]], ['lamps', 50000, [['run', 1000], ['take', 1], ['run', 1000], ['give', 1], ['run', 2500]]],
        ['bell', 80000, [['run', 4500]]], ['log', 80000, [...many(5, ['take', 2], ['run', 700], ['give', 2], ['run', 100]), ['take', 1], ['run', 4800], ['give', 1]]], ['fan', 20000, [['run', 2600]]], ['pump', 10000, [['run', 1300]]], ['spark', 4000, [['run', 450]]],
      ]];
      const H = [80000, 480000, 2400000][w], keys = ['pipe', 'card', 'book'].slice(0, w + 1).map(name => new Host('key', { name, holder: null })); let n = 0;
      // The rounds meet at bad moments on purpose: the log has a key when the valve wakes, and the long tasks wake just after that.
      const v0 = 4000 + Math.floor(r.rnd() * 1000), start = (name: string, every: number, i: number) => !w ? i * 900 : (name === 'valve' ? v0 : name === 'spark' ? Math.floor(r.rnd() * every) : name === 'log' ? v0 - 1500 - Math.floor(r.rnd() * 1500) : w > 1 && name === 'heater' ? v0 - 450 - Math.floor(r.rnd() * 150) : v0 + 200 + Math.floor(r.rnd() * 300)) % every;
      const ts: Task[] = T[w].map(([name, every, plan], i) => { const next = start(name, every, i); for (let t = next; t < H; t += every) n++; return { h: new Host('task', { name, rank: i + 1, every, due: null, state: 'asleep', wants: null, keys: new Tuple([...new Set(plan.filter(s => s[0] === 'take').map(s => keys[s[1]]))]) }), steps: [], plan, pc: 0, left: 0, every, next, rel: 0, due: 0, on: false, owed: 0, missed: false, worst: 0, why: '' } });
      r.total = n; r.world = { w, H, ts, keys, real: new Map(ts.map(t => [t.h, t])), last: null as Task | null, cols: [] as number[][], slot: -1, line: '' }; r.dawn = H + 200000;
    },
    consts: r => ({ TASKS: new Tuple(r.world.ts.map((t: Task) => t.h)) }),
    api: r => {
      const w = () => r.world, SLOT = 250;
      const wakeAt = () => w().ts.reduce((a: number, t: Task) => Math.min(a, t.next), Infinity) as number;
      const begin = (t: Task, at: number) => { t.on = true; t.missed = false; t.why = ''; t.pc = 0; t.rel = at; t.due = at + t.every; t.steps = t.plan.map(([k, x]) => [k, k === 'run' ? Math.round(x * (.75 + .25 * r.rnd())) : x]); t.left = t.steps[0][0] === 'run' ? t.steps[0][1] : 0; t.h.at.state = 'ready'; t.h.at.due = t.due };
      const why = (t: Task) => t.why ? `. It was stuck: ${t.why}` : '';
      const late = (t: Task) => { if (t.missed) return; t.missed = true; r.late++; t.worst = Math.max(t.worst, 1.01); w().line ||= `${t.h.at.name} was late${t.why ? `: ${t.why}` : ''}`; r.blame(`${t.h.at.name} was not done in time${why(t)}`); r.emit('lost', { road: w().ts.indexOf(t) }) };
      const look = () => { const s = w(), now = r.vm.now; let woke = false; for (const t of s.ts as Task[]) { while (t.next <= now) { if (t.on) { late(t); t.owed++ } else begin(t, t.next); woke = true; t.next += t.every; if (t.next >= s.H) t.next = Infinity } } return woke };
      /** Paints the time from a to b on the board, one column for each 250 µs. */
      const paint = (a: number, b: number, on: Task | null) => { const s = w(); for (let c = Math.floor(a / SLOT); c <= Math.floor((b - 1) / SLOT); c++) { if (c > s.slot) { s.slot = c; keep(s.cols, s.ts.map(() => 0), 56) } const col = s.cols[s.cols.length - 1]; s.ts.forEach((t: Task, i: number) => { const v = t === on ? s.keys.some((k: Host) => k.at.holder === t.h) ? 4 : 2 : t.on ? t.h.at.state === 'stuck' ? 3 : 1 : 0; if (v === 3 || t === on || !col[i]) col[i] = v }) } };
      const finish = (t: Task) => { const now = r.vm.now, s = w(); t.on = false; t.worst = Math.max(t.worst, (now - t.rel) / t.every); if (!t.missed) { if (now > t.due) late(t); else { r.good++; r.emit('send', { road: s.ts.indexOf(t), late: false }) } } t.h.at.state = 'asleep'; t.h.at.due = null; if (t.owed) { t.owed--; begin(t, (t.next === Infinity ? now : t.next - t.every) - t.owed * t.every) } };
      return {
        clock: () => r.vm.now,
        idle: () => { const s = w(); r.spend(1); if (look()) return null; const at = Math.min(wakeAt(), r.vm.now + 1e5), from = r.vm.now; rest(r, at); paint(Math.max(from, at - 56 * SLOT), at, null); s.last = null; look(); return null },
        run: (_v, [h]) => {
          const s = w(), t: Task = s.real.get(h) ?? raise('TypeError', `run() needs one of TASKS, not ${typeName(h ?? null)}`); r.spend(2); if (look()) return 'woke';
          if (!t.on) raise('ValueError', `${t.h.at.name} is asleep and has nothing to do now`); if (t.h.at.state === 'stuck') { const k = t.h.at.wants; raise('ValueError', `${t.h.at.name} is stuck. It wants the key of the ${k.at.name}, and ${k.at.holder.at.name} has it`) }
          if (s.last !== t) { r.spend(20); s.last = t }
          for (; ;) {
            if (look()) return 'woke'; const st = t.steps[t.pc]; if (!st) { finish(t); return 'done' } const [k, x] = st;
            if (k === 'run') { const a = r.vm.now, d = Math.min(t.left, Math.max(1, wakeAt() - a)); r.spend(d); paint(a, a + d, t); t.left -= d; if (t.left > 0) continue }
            else { const key: Host = s.keys[x]; if (k === 'take') { if (key.at.holder) { t.h.at.state = 'stuck'; t.h.at.wants = key; t.why = `${key.at.holder.at.name} had the key of the ${key.at.name}`; return 'stuck' } key.at.holder = t.h } else { key.at.holder = null; for (const o of s.ts as Task[]) if (o.h.at.wants === key) { o.h.at.wants = null; o.h.at.state = 'ready' } t.pc++; t.left = t.steps[t.pc]?.[1] ?? 0; return 'gave' } }
            t.pc++; t.left = t.steps[t.pc]?.[1] ?? 0;
          }
        },
      };
    },
    view: r => {
      const s = r.world, C = s.cols as number[][], W = 56, v: number[] = []; s.ts.forEach((_: Task, i: number) => { for (let c = 0; c < W; c++) v.push(C[C.length - W + c]?.[i] ?? 0) });
      const name = (t: Task) => t.h.at.name as string, st = (t: Task) => t.h.at.state;
      return [
        { kind: 'grid', label: 'One row a task, 250 µs a field. Yellow: runs. Blue: runs with a key. Red: stuck. Grey: waits', w: W, v },
        { kind: 'cells', label: `The rows from the top. Red: stuck now. ${s.line || 'Nobody was late so far'}`, v: s.ts.map(name), mark: some(s.ts.length, i => s.last === s.ts[i]), bad: some(s.ts.length, i => st(s.ts[i]) === 'stuck') },
        { kind: 'bars', label: 'The longest that each task needed, in percent of its time. Over 100 is late', v: s.ts.map((t: Task) => Math.round(Math.min(1.5, t.worst) * 100)), names: s.ts.map(name), max: 150, limit: 100, bad: some(s.ts.length, i => s.ts[i].worst > 1) },
      ];
    },
    hints: ['Look at the bars: who needs more than 100 percent of its time? Then find its row in the big picture. Is it grey (it waits because somebody else runs) or red (it is stuck on a key)? These are two different faults.', 'The grey ones first. Two tasks are ready. One must be done within 4,000 µs, the other within 80,000. Which of them can wait? What does the wall say about it?', 'Now the red ones. The valve is stuck because the log has the key. The log could give it back after 500 µs of work. But who runs in that time, and why? What could you do for the log, just until the key is back? And what if the one with the key is stuck as well?', 'while is_open():\n    # everybody who is awake, ready or stuck\n    # task = the one with ...\n    while task.state == \'stuck\':\n        task = ...      # who can end this?\n    run(task)'],
    card: { name: 'Rate-monotonic scheduling, priority inversion and priority inheritance', plain: 'The task that comes round most often gets the highest priority. If it waits for a lock, the task that holds the lock runs with that priority until it lets go.', work: 'In 1997 the Mars Pathfinder kept restarting itself on Mars. An important task waited for a lock that an unimportant weather task held, and tasks in the middle kept the weather task from running, until a watchdog gave up and restarted everything. The engineers found it on a copy of the machine on Earth, and switched on priority inheritance for that lock from there. In FreeRTOS a mutex made with xSemaphoreCreateMutex() has it, and a binary semaphore does not. Rate-monotonic order is proven safe up to about 69 percent load, and often works above that, as it did tonight. Real kernels lift the priority of the lock holder. You reached the same by running the holder in the place of the one who waits. Short work under a lock helps more than any rule.', practise: 'LeetCode 1834 Single-Threaded CPU for the ready queue. With FreeRTOS on a board or in a simulator: build three tasks and one binary semaphore that show the inversion, then change it to a mutex.', say: 'What is priority inversion? Why is it not enough to give the important task an even higher priority?', twist: 'Give each key the priority of its most hurried user, and lift every task that takes the key at once, before anyone waits. What gets simpler, and what do you have to know in advance?' },
    found: ['The valve opens, the valve closes, and the lamps no longer blink when somebody writes in the log.', 'Juno takes the list off the wall, turns it round, and writes on the back: "Loud is not the same as soon."'],
  },
  {
    id: 'asleep-mostly', title: 'Asleep, mostly', job: 'Make one battery last for two years', place: 'river', need: [1, .97, .97], sizes: ['4 days', '60 days', '2 years'], par: 438, words: ['Arrived', 'Late or never', 'Still to come'],
    brief: ['Out in the river mouth stands a pole with a gauge, a radio and one battery of 750 mAh. Somebody has to row out to change it. "I will not row," says Juno. "So it has to last two years. Do what I do. Sleep."', 'Every 12 hours measure the level, within 15 minutes after the time n * EVERY, and send it to the shore. The shore wants each number within three days. If the level is HIGH or more, it wants the number within an hour, every single time. Of 100 normal numbers 3 may be lost. An empty battery loses the night.', 'An awake machine takes 20 mA, and an open radio takes far more. Everything out there is old. The gauge hangs sometimes, and so does the radio, and then your program stands in that line for ever, awake. Both work again after they have been switched off, by sleep or by a restart. Two years are 17,520 hours, so 1 mA the whole time would need 17,520 mAh. The machine is slow: a tick is a tenth of a second.'],
    calls: [
      ['is_open()', 'free', 'True while numbers are still missing on the shore'], ['clock()', 'free', 'Whole seconds since the first evening. This small clock never stops'], ['EVERY', 'free', 'Seconds from one reading to the next: 43,200, or 12 hours. Reading n belongs to the time n * EVERY'], ['HIGH', 'free', 'From this level on, the shore must know within an hour'],
      ['measure()', '5 s, at 20 mA', 'The water level now. Sometimes the gauge hangs, and then this never returns'],
      ['connect()', '8 to 20 s, at 120 mA', 'Switch the radio on and find the shore. It stays on until you sleep. Sometimes it never finds the shore, and never returns'], ['send(n, level)', '0.2 s, at 120 mA', 'Send reading number n. The radio must be connected'],
      ['nap(seconds)', 'the time, at 1 mA', 'Sleep lightly. Your variables stay'], ['deep_sleep(seconds)', 'the time, at 0.01 mA', 'Everything is switched off. Then the program starts again from its first line, and all variables are gone'],
      ['keep(name, value)', '0.1 s', 'Put a value into the little memory that is never switched off. It holds 64 values'], ['kept(name)', '0.1 s', 'Get it back, or None'],
      ['watchdog(seconds)', '0.1 s', 'Wake the dog. If nobody feeds it for this long, it starts the machine again, from the first line'], ['feed()', '0.1 s', 'Feed the dog. It counts from 0 again'],
      ['every(seconds, handler)', '0.1 s', 'Call your function handler() again and again. It cuts into whatever is going on, also into a call that hangs'], ['battery()', '0.1 s', 'What is left in the battery, in mAh'],
    ],
    start: `# Measure, send, and wait for the next reading.
n = 0
while is_open():
    level = measure()
    connect()
    send(n, level)
    n = n + 1
    nap(n * EVERY - clock())
`,
    unit: 'mAh taken from the battery', score: r => Math.round(r.world.sum), judge: r => { const s = r.world; return s.empty ? `the battery was empty on day ${s.empty} of ${s.N / 2}` : s.floods ? `the water was high ${s.floods} time${s.floods > 1 ? 's' : ''}, and the shore was not told within an hour` : '' },
    setup(r, w) {
      const E = 432000, N = [8, 120, 1460][w], HIGH = 250, L: number[] = []; let flood = 0, next = w ? 12 + Math.floor(r.rnd() * 20) : 9999;
      for (let k = 0; k < N; k++) { if (k === next) { flood = 1 + Math.floor(r.rnd() * 3); next = k + [0, 40, 110][w] + Math.floor(r.rnd() * 60) } L.push(flood-- > 0 ? HIGH + 10 + Math.floor(r.rnd() * 120) : Math.round(120 + 50 * Math.sin(k / 40) + r.rnd() * 60)) }
      r.total = N; r.world = { w, E, N, HIGH, L, CAP: 750, floods: 0, KIND: ['asleep', 'awake', 'gauge', 'radio', 'hanging'], used: [0, 0, 0, 0, 0], sum: 0, from: 0, got: Array(N).fill(0), low: 0, on: false, bad: '', dog: null as { ms: number; at: number } | null, timer: null as { ms: number; at: number; fn: Val } | null, inside: false, mem: new Map<string, { v: Val; n: number }>(), hist: [100], tick: 0, resets: 0, boots: 0, hang: [[0, 0], [.02, .06], [.015, .05]][w], first: w ? 5 + Math.floor(r.rnd() * 15) : 1e9, calls: 0, up: false, empty: 0 }; r.dawn = N * E + 9 * E;
    },
    consts: r => ({ EVERY: r.world.E / 10, HIGH: r.world.HIGH }),
    api: r => {
      // One tick is a tenth of a second. The player only sees seconds.
      const w = () => r.world, DAY = 864000, day = (t: number) => Math.floor(t / DAY) + 1;
      const use = (kind: number, time: number, mA: number) => { const s = w(), x = time * mA / 36000; s.used[kind] += x; s.sum += x; while (r.vm.now >= s.tick) { keep(s.hist, Math.max(0, Math.round(1000 - 1000 * s.sum / s.CAP) / 10), 70); s.tick += Math.ceil(s.N * s.E / 68) } };
      const dead = () => { const s = w(); if (s.sum < s.CAP || s.empty) return; s.empty = day(r.vm.now); r.blame(s.bad === 'gauge' ? `the gauge hung, and nobody started the machine again. The battery was empty on day ${s.empty}` : s.bad ? `the radio never found the shore, and nobody started the machine again. The battery was empty on day ${s.empty}` : `the battery was empty on day ${s.empty}`); r.lost += r.left; r.emit('dark', { road: 0 }) };
      const again = (): never => { const s = w(); if (++s.boots > 9000) { r.blame('the machine was started 9,000 times, and its contacts are worn out'); r.lost += r.left; throw new Halt('done') } throw RESTART };
      /** Everything that waits for a number whose time is over. */
      const look = () => { const s = w(), now = r.vm.now; if (now > s.from) use(1, now - s.from, s.on ? 60 : 20); s.from = now; if (!s.up) { s.up = true } while (s.low < s.N && due(s.low) < now) { if (s.got[s.low] < 3) { s.got[s.low] = 3; r.late++; r.blame(`reading ${s.low} (day ${day(s.low * s.E)}) did not reach the shore in time`); r.emit('lost', { road: s.low % 40 }) } s.low++ } for (let k = s.low; k < Math.min(s.N, s.low + 8); k++) if (s.got[k] < 3 && due(k) < now) { s.got[k] = 3; r.late++; r.blame(`reading ${k} was ${s.L[k]} cm, above HIGH, and the shore did not hear of it within an hour`); s.floods++; r.emit('lost', { road: k % 40 }) } dead() };
      const due = (k: number) => k * w().E + (w().L[k] >= w().HIGH ? 36000 : 3 * DAY + 36000);
      const bite = () => { const s = w(); look(); if (r.left <= 0) return; s.resets++; s.bad = ''; r.emit('knock'); r.vm.sleep(5); s.from = r.vm.now; again() };
      const cutIn = () => { const s = w(); if (s.dog && r.vm.now >= s.dog.at) bite(); if (s.timer && !s.inside && r.vm.now >= s.timer.at && r.left > 0) { s.timer.at = r.vm.now + s.timer.ms; s.inside = true; try { r.vm.call(s.timer.fn, []) } finally { s.inside = false } } };
      /** From now on the dog and the timer also cut into the player's own code, between any two steps that take time. */
      const arm = () => { const vm = r.vm, plain = VM.prototype.charge; if (vm.charge === plain) vm.charge = n => { plain.call(vm, n); if (vm === r.vm) cutIn() } };
      /** Time goes by in one of the machine's states. The dog and the timer cut in at their exact moment. */
      const pass = (time: number, kind: number, mA: number) => {
        const s = w(); let left = time;
        while (left > 0 && r.left > 0) {
          const now = r.vm.now, d = Math.max(0, Math.ceil(Math.min(left, (s.dog?.at ?? Infinity) - now, s.timer && !s.inside ? s.timer.at - now : Infinity, (s.CAP - s.sum) * 36000 / mA + 1))); r.vm.sleep(d); r.waited += d; left -= d; s.from = r.vm.now; use(kind, d, mA); dead(); if (r.left <= 0) return;
          cutIn();
        }
      };
      const busy = (time: number) => { look(); const s = w(); if (r.left > 0) { r.spend(time); look() } };
      const span = (x: Val, f: string, lo: number) => { const n = num(x, 'the time'); if (n < lo) raise('ValueError', `${f}() needs at least ${lo} second${lo > 1 ? 's' : ''}, not ${n}`); return Math.ceil(Math.min(1e9, n) * 10) };
      const off = () => { const s = w(); s.on = false; s.bad = '' };
      return {
        is_open: () => { look(); return r.left > 0 }, clock: () => Math.floor(r.vm.now / 10), battery: () => { busy(1); return new Flt(Math.max(0, Math.round((w().CAP - w().sum) * 10) / 10)) },
        measure: () => { look(); const s = w(); if (s.w && ++s.calls === s.first || r.rnd() < s.hang[0]) s.bad ||= 'gauge'; if (s.bad === 'gauge') pass(Infinity, 4, s.on ? 60 : 20); pass(50, 2, s.on ? 60 : 20); const k = Math.min(s.N - 1, Math.floor(r.vm.now / s.E)), old = r.vm.now - k * s.E > 9000; if (!old && !s.got[k]) s.got[k] = 2; return old ? s.L[k] + 7 + k % 5 : s.L[k] },
        connect: () => { look(); const s = w(); if (s.on) return null; if (r.rnd() < s.hang[1]) s.bad = 'radio'; if (s.bad === 'radio') pass(Infinity, 4, 120); pass(80 + Math.floor(r.rnd() * 120), 3, 120); s.on = true; return null },
        send: (_v, [x, v]) => {
          const s = w(), k = int(x, 'the reading', 0), level = num(v, 'the level'); look(); if (!s.on) raise('RuntimeError', 'the radio is not connected. Call connect() first'); if (k * s.E > r.vm.now) raise('ValueError', `reading ${k} is still in the future`); pass(2, 3, 120); look(); if (r.left <= 0 || k >= s.N || s.got[k] === 3 || s.got[k] === 4) return null;
          if (level !== s.L[k]) { s.got[k] = 3; r.lost++; r.blame(`reading ${k} arrived as ${level}, but at that time the water stood at ${s.L[k]}`); r.emit('lost', { road: k % 40 }) } else { s.got[k] = 4; r.good++; r.emit('send', { road: k % 40, late: false }) } return null;
        },
        nap: (_v, [x]) => { const n = Math.ceil(Math.max(.1, Math.min(1e9, num(x, 'the time'))) * 10), s = w(), dog = s.dog, timer = s.timer, now = r.vm.now; busy(1); off(); s.dog = s.timer = null; pass(n, 0, 1); if (dog) { dog.at += r.vm.now - now; s.dog = dog } if (timer) { timer.at += r.vm.now - now; s.timer = timer } look(); return null },
        deep_sleep: (_v, [x]) => { const n = span(x, 'deep_sleep', 1), s = w(); busy(1); off(); s.dog = s.timer = null; pass(n, 0, .01); if (r.left <= 0) return null; r.vm.sleep(3); s.from = r.vm.now; use(1, 3, 20); look(); if (r.left <= 0) return null; return again() },
        keep: (_v, [a, x]) => { const k = label(a, 'keep'), c = copy(x === undefined ? raise('TypeError', 'keep() needs a name and a value') : x, 'keep'), m = w().mem; busy(1); let n = c.n; for (const [q, o] of m) if (q !== k) n += o.n; if (n > 64) raise('MemoryError', `the little memory holds 64 values, and this would make ${n}`); m.set(k, c); return null },
        kept: (_v, [a]) => { const c = w().mem.get(label(a, 'kept')); busy(1); return c ? copy(c.v, 'keep').v : null },
        watchdog: (_v, [x]) => { const n = span(x, 'watchdog', 1); busy(1); w().dog = { ms: n, at: r.vm.now + n }; arm(); return null },
        feed: () => { busy(1); const d = w().dog; if (d) d.at = r.vm.now + d.ms; return null },
        every: (vm, [x, f]) => { const n = span(x, 'every', 1); if (!['function', 'method', 'builtin_function_or_method'].includes(typeName(f))) raise('TypeError', `every() needs the name of a function, without brackets, not ${typeName(f)}`); busy(1); w().timer = { ms: n, at: vm.now + n, fn: f }; arm(); return null },
      };
    },
    reboot: r => { const s = r.world; s.dog = s.timer = null; s.inside = false; s.on = false; s.bad = '' },
    view: r => {
      const s = r.world, now = r.vm.now, W = 60, k0 = Math.max(0, Math.min(s.N - W * 2, Math.floor(now / s.E / 2) * 2 - W * 2 + 8)), v: number[] = []; for (let h = 0; h < 2; h++) for (let i = 0; i < W; i++) { const k = k0 + i * 2 + h; v.push(k < s.N ? s.got[k] : 0) }
      const even = s.hist.map((_: number, i: number) => Math.min(100, Math.max(0, 100 - (Math.floor(now / Math.ceil(s.N * s.E / 68)) - s.hist.length + 1 + i) * 100 / 68)));
      return [
        { kind: 'line', label: s.empty ? `The battery, in percent. It was empty on day ${s.empty}` : `The battery, in percent, and the line it must stay above. Day ${Math.floor(now / 864000) + 1}`, v: s.hist.slice(), v2: even, max: 100 },
        { kind: 'bars', label: `Where the charge went, in mAh. The battery had ${s.CAP}. The dog bit ${s.resets} times`, v: s.used.map((x: number) => Math.round(x)), names: s.KIND, bad: s.used[4] > 60 ? [4] : [] },
        { kind: 'grid', label: 'Readings, two each day. Yellow: measured, not sent. Blue: arrived. Red: too late or wrong', w: W, v },
      ];
    },
    hints: ['Look where the charge goes: the bars show it for each part. If one bar has eaten the battery, that is your first problem. If the battery falls like a stone within a day or two, something hangs.', 'Do the sum. What does the light sleep need for two years? What does the deep one need? Deep sleep takes your variables away, so which few numbers must you keep, and what should the first lines of the program do with them?', 'The radio needs a long time to find the shore, and then each number is quick. How many numbers can wait for the next talk, and which one must not? And for the hanging: the dog helps only if it is fed by the program that does the work, at points where the work has really gone on. How long is the longest healthy step?', 'watchdog(...)              # longer than any healthy step\nlog = kept(\'log\') or []\nn = kept(\'next\') or 0\nif clock() >= n * EVERY:\n    # measure, put it in the log, and keep both at once\nif ... :                   # enough numbers, or high water\n    # connect, send all, and keep an empty log\n# sleep until the next reading is due.  How long is that?\ndeep_sleep(...)'],
    card: { name: 'Duty cycle, deep sleep and a watchdog', plain: 'Sleep nearly always, wake up for a moment, do several things in one go, and let a separate timer restart you when you hang.', work: 'Water meters, door sensors, bike trackers and heart monitors live like this. Average current decides the life of the battery: add up current times time for each state, and look at the biggest part first. It is often the radio. On an ESP32 this is esp_deep_sleep_start(), and variables marked RTC_DATA_ATTR survive. The dog is fed with esp_task_wdt_reset(), or HAL_IWDG_Refresh() on an STM32. Feed it from the main work, never from a timer interrupt: the timer goes on ticking happily while the program hangs. Simplified here: a real battery loses charge by itself and gives less in the cold, and the small clock drifts by seconds a day, or by far more if it has no crystal.', practise: 'Take the datasheet of any small microcontroller. Find the current in run mode and in its deepest sleep, then work out the battery life for one reading each hour. Then measure a real board: the lamp on it often takes more than the chip asleep.', say: 'Your device should run for two years and is dead after three months. How do you find out where the charge goes?', twist: 'One night the shore has no power for a week, and the radio finds nobody. How often should you try, so that the battery lives and the numbers still arrive?' },
    found: ['For two years a number has come in from the river mouth at noon and at midnight. On two nights it came early, and people carried their beds upstairs in good time.', 'The pole is asleep now. So is Juno, with one hand on the bell. She wakes when it moves, nods, and is asleep again before you have finished the sentence.'],
  },
  {
    id: 'new-heart', title: 'A new heart', job: 'Change the program of a running machine, and never kill it', boss: true, place: 'yard', storm: .8, need: [1, 1, 1], sizes: ['3 new hearts', '16 new hearts, power cuts', '60 new hearts, everything'], par: 6285, words: ['Settled right', 'Wrong or late', 'Still to come'],
    brief: ['The heating of the engine room and of the whole street hangs on one machine, and its program is called the heart. New hearts come in over the radio. The house has power cuts tonight, some of them one after the other, every few seconds. Each time your program starts again from its first line, and only your notes and the two slots remain.', 'Slot 0 holds the heart that runs now, version 1. Settle every new heart within 60 seconds. Accept it with True when a slot holds all its pages and it has done 20 beats in a row without a stop. Refuse it with False when it is no good. Some are false: somebody else made them, and they must not do one single beat. Some are damaged: their pages do not fit the check number, even if they seem to beat well. Some are older than what you have. And some are real and whole, and still hang after a few beats.', 'The pipes must not freeze: there may never be more than 2,000 ms from one beat to the next while the power is on. A dog watches the beats. If a heart hangs, or if a slot does not hold a whole heart, the dog bites and your program starts from the top. After 12 bites without a way out the machine is dead.'],
    calls: [
      ['is_open()', 'free', 'True until every new heart is settled'], ['clock()', 'free', 'The time now, in ms'], ['woke_by()', 'free', 'Why your program started from the top: \'power\' or \'dog\''],
      ['beat(slot)', '100 ms', 'Let the heart in slot 0 or 1 do its work for one beat. If it hangs, the dog bites after 500 ms and everything starts again'],
      ['offer()', '1 ms', 'The new heart that waits to be settled, or None. It has .version, .pages (how many) and .check'],
      ['genuine(heart)', '200 ms', 'True if the seal on .version, .pages and .check was made with the key of the engine room'],
      ['fetch(heart, page)', '30 ms', 'Get one page over the radio: a whole number. Raises OSError when the radio fails'],
      ['wipe(slot, page)', '40 ms', 'Make a page empty'], ['write(slot, page, data)', '10 ms', 'Write a page. It must be empty, or you get a mix of old and new'], ['read(slot, page)', '1 ms', 'What is on a page now. None if it is empty'],
      ['check(slot, pages)', '4 ms a page', 'The check number of the first pages of a slot, as they are now'],
      ['note(name, value)', '5 ms', 'Write a note that survives everything. A power cut comes before it or after it, never in the middle'], ['noted(name)', '1 ms', 'Read a note back, or None'],
      ['settle(heart, good)', '5 ms', 'True: this heart is in and healthy. False: you refuse it'],
    ],
    start: `# Slot 0 holds the heart that runs now. It is version 1.
def get(heart, page):
    while True:
        try:
            return fetch(heart, page)
        except OSError:
            pass        # the radio failed. Ask again

while is_open():
    beat(0)
    heart = offer()
    if heart:
        for page in range(heart.pages):
            data = get(heart, page)
            wipe(0, page)
            write(0, page, data)
        for i in range(20):
            beat(0)
        settle(heart, True)
`,
    unit: 'ms for one new heart', score: r => Math.round(r.world.hearts.reduce((a: number, u: Heart & { took?: number }) => a + (u.took ?? 60000), 0) / r.world.hearts.length),
    setup(r, w) {
      const N = [3, 16, 60][w], P = [12, 30, 60][w], page = () => 1 + Math.floor(r.rnd() * 16000000), hearts: Heart[] = [], kinds: Kind[] = w ? shuffle(Array.from({ length: N }, (_, i) => (['good', 'sick', 'good', 'false', 'good', 'broken', 'good', 'old'] as Kind[])[i % 8]), r.rnd) : ['good', 'good', 'good'];
      let t = 1500, v = 1, cur = 1; const first: Heart = { h: new Host('heart', { version: 1, pages: P, check: 0 }), v: 1, kind: 'good', pages: Array.from({ length: P }, page), check: 0, at: 0, due: 0, dies: 0, s: 4, well: true, ran: true };
      if (w && kinds[0] === 'old') { const i = kinds.indexOf('good');[kinds[0], kinds[i]] = [kinds[i], kinds[0]] }
      for (const k of kinds) { const old = k === 'old' && cur > 1; if (!old) v += 1 + Math.floor(r.rnd() * 3); const ver = old ? 1 + Math.floor(r.rnd() * (cur - 1)) : v, n = P - Math.floor(r.rnd() * P * .3), pages = Array.from({ length: n }, page), check = k === 'broken' ? Math.floor(r.rnd() * 1000003) : sumUp(pages); hearts.push({ h: new Host('heart', { version: ver, pages: n, check }), v: ver, kind: k === 'old' && !old ? 'good' : k, pages, check, at: Math.round(t), due: Math.round(t + 60000), dies: 3 + Math.floor(r.rnd() * 14), s: 0, well: false, ran: false }); if (k === 'good' || k === 'old' && !old) cur = v; t += 9000 + r.rnd() * 9000 }
      // Cuts come alone, and in three storms with one every few seconds. Some wait for the moment just after a trial.
      const cuts: { at: number; late: boolean }[] = []; if (w) { for (let i = 0; i < [0, 8, 30][w]; i++) cuts.push({ at: 3000 + (t - 4000) * (i + r.rnd()) / [1, 8, 30][w], late: i % 3 === 0 }); if (w > 1) for (let k = 0; k < 3; k++) { let u = t * (.15 + .28 * k + r.rnd() * .1); for (let i = 0; i < 18; i++) { u += 4300 + r.rnd() * 1200; cuts.push({ at: u, late: false }) } } }
      r.total = N; r.world = { w, P, N, hearts, first, slots: [[...first.pages], Array(P).fill(WIPED)] as number[][], real: new Map(hearts.map(u => [u.h, u])), cuts: cuts.sort((a, b) => a.at - b.at).map(c => ({ ...c, at: Math.round(c.at) })), fuse: -1, notes: new Map<string, { v: Val; n: number }>(), run: { slot: -1, n: 0 }, img: [first, null] as (Heart | null)[], bites: 0, why: 'power', last: 0, gap: 0, worst: 0, cold: 0, lastGood: 0, evil: '', dead: false, torn: new Set<number>(), told: [] as [number, boolean][], busyPage: [-1, -1], cutN: 0, safe: 0 }; r.dawn = Math.round(t + 130000);
    },
    api: r => {
      const w = () => r.world, LIMIT = 2000, slot = (x: Val) => int(x, 'the slot', 0, 1), page = (x: Val) => int(x, 'the page', 0, w().P - 1), heart = (h: Val, f: string): Heart => w().real.get(h) ?? raise('TypeError', `${f}() needs a heart, such as the one from offer(), not ${typeName(h ?? null)}`);
      const cold = () => { const s = w(), g = r.vm.now - s.last; s.gap = g; if (g > s.worst) s.worst = g; if (g > LIMIT && !s.coldNow) { s.coldNow = true; s.cold++; r.blame(`the machine stood still for more than ${LIMIT} ms`); r.emit('dark', { road: 0 }) } };
      const down = (ms: number, why: string) => { const s = w(); r.vm.sleep(ms); s.why = why; s.run = { slot: -1, n: 0 }; if (why === 'power') { s.last = r.vm.now; s.cutN++; r.strike() } r.emit('knock'); throw RESTART };
      /** A power cut that is due waits for a random number of calls, so it can fall between any two of them. `half` runs when it falls in the middle of this one. */
      const cut = (half?: () => void, note = false) => { const s = w(), c = s.cuts[0]; if (!c || r.vm.now < c.at || r.left <= 0) return; if (c.late && r.vm.now < c.at + 15000) { if (s.run.n < 20 || !note && s.fuse < 0) return; if (s.fuse < 0) s.fuse = Math.floor(r.rnd() * 3) } else if (s.fuse < 0) s.fuse = Math.floor(r.rnd() * 14); if (s.fuse-- > 0) return; s.fuse = -1; s.cuts.shift(); if (s.cuts[0]) s.cuts[0].at = Math.max(s.cuts[0].at, r.vm.now + 4000); half?.(); down(300, 'power') };
      const step = (ms: number, half?: () => void) => { r.spend(ms); cold(); cut(half) };
      /** Which heart a slot holds now, if all its pages are right. */
      const see = (k: number) => { const s = w(), a: number[] = s.slots[k]; s.img[k] = [s.first, ...s.hearts].find((u: Heart) => u.pages.every((x, i) => a[i] === x)) ?? null; s.stale = false };
      const put = (k: number, p: number, x: number) => { const s = w(); s.slots[k][p] = x; s.img[k] = undefined; s.busyPage = [k, p]; s.torn.delete(k * 100 + p); if (s.run.slot === k) s.run = { slot: -1, n: 0 } };
      const junk = () => Math.floor(r.rnd() * WIPED);
      const open = () => w().hearts.find((u: Heart) => !u.s) as Heart | undefined;
      const tick = () => { const u = open(); if (u && r.vm.now > u.due) { u.s = 3; r.late++; keep(w().told, [u.v, false], 16); r.blame(`version ${u.v} was not settled within 60 seconds`); r.emit('lost', { road: u.v % 40 }) } };
      return {
        clock: () => r.vm.now, woke_by: () => w().why,
        beat: (_v, [x]) => {
          const s = w(), k = slot(x); tick(); if (s.img[k] === undefined) see(k); const u: Heart | null = s.img[k]; if (s.run.slot !== k) s.run = { slot: k, n: 0 };
          if (!u || u.kind === 'sick' && s.run.n >= u.dies) { r.spend(500); cold(); if (++s.bites >= 12 && !s.dead) { s.dead = true; r.blame(u ? `the machine tried version ${u.v} again and again, and it always hung` : `slot ${k} does not hold a whole heart, and the machine started it again and again`); r.lost += r.left; r.emit('dark', { road: 0 }); throw new Halt('done') } return down(100, 'dog') }
          r.spend(100); cold(); s.last = r.vm.now; s.coldNow = false; s.run.n++; if (u.kind === 'false' && !s.evil) { s.evil = `version ${u.v} was not made in the engine room, and it was allowed to run`; r.blame(s.evil) } if (s.run.n >= 20) { u.well = true; if (u.kind !== 'sick') s.bites = 0 } cut(); return null;
        },
        offer: () => { step(1); tick(); const u = open(); return u && u.at <= r.vm.now ? u.h : null },
        genuine: (_v, [h]) => { const u = heart(h, 'genuine'); step(200); return u.kind !== 'false' },
        fetch: (_v, [h, p]) => { const u = heart(h, 'fetch'), n = int(p, 'the page', 0, u.pages.length - 1); step(30); if (w().w && r.rnd() < .04) raise('OSError', 'the radio lost this page. Ask again'); return u.pages[n] },
        wipe: (_v, [x, p]) => { const k = slot(x), n = page(p); step(40, () => { put(k, n, junk()); w().torn.add(k * 100 + n) }); put(k, n, WIPED); return null },
        write: (_v, [x, p, d]) => { const k = slot(x), n = page(p), v = int(d, 'the data of a page', 0, WIPED), old = w().slots[k][n]; step(10, () => { put(k, n, old & (v | junk())); w().torn.add(k * 100 + n) }); put(k, n, old & v); if ((old & v) !== v) { w().torn.add(k * 100 + n); r.blame(`page ${n} of slot ${k} was not empty when it was written, so now it is a mix`) } return null },
        read: (_v, [x, p]) => { const v = w().slots[slot(x)][page(p)]; step(1); return v === WIPED ? null : v },
        check: (_v, [x, n]) => { const k = slot(x), c = int(n, 'the number of pages', 1, w().P); step(4 * c); return sumUp(w().slots[k].slice(0, c)) },
        note: (_v, [a, x]) => { const k = label(a, 'note'), c = copy(x === undefined ? raise('TypeError', 'note() needs a name and a value') : x, 'note'), s = w(); if (c.n > 64) raise('ValueError', `one note holds at most 64 values, not ${c.n}`); if (s.notes.size >= 16 && !s.notes.has(k)) raise('ValueError', 'there is room for 16 notes'); r.spend(5); cold(); if (r.rnd() < .5) cut(undefined, true); s.notes.delete(k); s.notes.set(k, c); cut(undefined, true); return null },
        noted: (_v, [a]) => { const c = w().notes.get(label(a, 'noted')); step(1); return c ? copy(c.v, 'note').v : null },
        settle: (_v, [h, g]) => {
          const u = heart(h, 'settle') as Heart & { took?: number }, s = w(), yes = r.vm.truth(g === undefined ? null : g); step(5); tick(); if (u.s) return null; if (s.img[0] === undefined) see(0); if (s.img[1] === undefined) see(1); const inside = s.img.includes(u);
          const why = yes ? u.kind === 'false' ? 'its seal is false' : u.kind === 'broken' ? 'its pages do not match its check number' : u.kind === 'old' ? 'it is older than the heart you had' : u.kind === 'sick' ? 'it hangs after a few beats' : !inside ? 'no slot holds all its pages' : !u.well ? 'it never did 20 beats in a row' : '' : u.kind === 'good' ? u.well ? 'it was in and healthy' : 'there was nothing wrong with it' : '';
          u.s = why ? 3 : 4; u.took = r.vm.now - u.at; keep(s.told, [u.v, !why], 16); s.bites = 0; if (why) { r.lost++; r.blame(`version ${u.v} was ${yes ? 'accepted, but' : 'refused, but'} ${why}`); r.emit('lost', { road: u.v % 40 }) } else { r.good++; r.emit('send', { road: u.v % 40, late: false }) } cut(undefined, true); return null;
        },
      };
    },
    judge: r => { const s = r.world; return s.dead ? 'the machine is dead' : s.evil || (s.cold ? `the machine stood still for more than 2,000 ms, ${s.cold} time${s.cold > 1 ? 's' : ''}` : '') },
    view: r => {
      const s = r.world, W = s.P, v = Array(W * 3).fill(0); for (let k = 0; k < 2; k++) { const u = s.img[k]; for (let i = 0; i < W; i++) v[k * 2 * W + i] = s.torn.has(k * 100 + i) ? 3 : s.slots[k][i] === WIPED ? 0 : s.busyPage[0] === k && s.busyPage[1] === i ? 2 : u && i < u.pages.length ? 4 : 1 }
      const say = (x: Val): string => x === null ? 'None' : x instanceof Tuple || x instanceof List ? x.a.map(say).join(' ') : x instanceof Flt ? String(x.f) : typeof x === 'object' ? '...' : String(x), notes = [...s.notes].slice(-8) as [string, { v: Val }][], on = s.run.slot;
      return [
        { kind: 'grid', label: `Slot 0 above, slot 1 below. Blue: a whole heart. Red: a torn page. ${on < 0 ? s.bites ? `The dog bit ${s.bites} times` : 'Nothing beats' : `Slot ${on} beats, ${s.run.n} in a row`}`, w: W, v },
        { kind: 'cells', label: `Your notes. Power cuts: ${s.cutN}. Longest time without a beat: ${s.worst} of 2,000 ms`, v: notes.length ? notes.map(([k, c]) => `${k}: ${say(c.v)}`.slice(0, 16)) : [null], bad: s.cold && notes.length ? notes.map((_, i) => i) : [] },
        { kind: 'cells', label: 'Versions you settled, newest last. Red: wrong or late', v: s.told.length ? s.told.map((x: any) => x[0]) : [null], bad: some(s.told.length, i => !s.told[i][1]) },
      ];
    },
    hints: ['Read the first thing that went wrong. Then put your finger on any line of your program and say: the power goes now. What do the slots hold, what do the notes say, and what will your first line do next?', 'What if there is always one whole heart that you do not touch? Which of the two slots may you write to, and at which single moment does the other one become the main one?', 'Order matters. Is it older? Who made it? Are all pages in the slot right, as they lie there now? Only then may it beat, on trial. Before the trial, leave a note, because a dog that bites will take your variables. And what if the power goes after the switch, but before you have settled it?', 'slot, version = noted(...) or (0, 1)\n# started by the dog, and a note says we were trying this one?\n#     refuse it\nwhile is_open():\n    beat(slot)\n    heart = offer()\n    # the same version as ours?  Then it is in already\n    # older, or a false seal?    Refuse\n    # fill the OTHER slot. A few pages, a note, a beat\n    # check the other slot.      Wrong? Refuse\n    # note the trial, then 20 beats in the other slot\n    # one single note that says which slot is main now'],
    card: { name: 'Firmware update over the air: two slots, signature, trial start, rollback', plain: 'Never touch the program that works. Fill a second slot, prove it, try it with a note that says so, and switch over with one write that cannot be cut in half.', work: 'Phones, cars, routers and lamps update themselves this way. MCUboot does it on many small chips. On an ESP32 the new program must call esp_ota_mark_app_valid_cancel_rollback(), or the old one comes back at the next start. A checksum finds damage, but anyone can compute one. Only a signature shows who made it, and a version rule stops an attacker from sending an old real program with a known hole. Simplified here: a page is one number, and the note that cannot be cut in half comes for free. On a real chip you build it from two records with a counter and a checksum, and read the newest whole one. The small boot program that does all this is normally never updated itself.', practise: 'On an ESP32, run the OTA example of ESP-IDF with rollback switched on, and pull the plug at bad moments. Without hardware: write the same state machine in C against a file that stands in for the flash memory, and stop it after every single write.', say: 'Draw the states of an update with two slots. Show for each arrow what happens when the power goes there.', twist: 'There are ten thousand machines, and the new heart hangs only in cold rooms. Whom do you update first, and what would make you stop?' },
    found: ['The heart beats in the other slot now, and the pipes tick as they get warm. In the whole street not one window went cold.', '"You changed its heart while it was walking," says Juno, and that is the longest sentence you have heard from her tonight. She switches off the lamp so that you can see the water. Far out the light blinks, and for once you catch a piece of it. The third word is A.'],
  },
];
