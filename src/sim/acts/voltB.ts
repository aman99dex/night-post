import { Tuple, raise, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { num, shuffle, Flt, Host } from '../kit.ts';

const f1 = (x: number) => x.toFixed(1), f2 = (x: number) => x.toFixed(2);
const within = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** Noise with a bell shape and the given spread. */
const bell = (r: Run, sd: number) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd()) * sd;

// ---- how many steps ----
/** One oven and everything its wire does to the reading. All in degrees. The sums say later what spoiled an answer. */
type Oven = { T: number; ok: number; hum: number; ph: number; sd: number; n: number; sHum: number; sSd: number; top: number; fine: number; feel: number };
const TOP = 1023, INNER = 1.083, NOMINAL = 5, CYCLE = 200, ROOM = 80;

const steps: Night = {
  id: 'how-many-steps', place: 'yard', words: ['Right', 'Wrong or late', 'Waiting'],
  title: 'How many steps', job: 'Say how hot each oven is', need: [.9, .9, .94], sizes: ['12 ovens, within 1 degree', '40 ovens, within half a degree', '120 ovens, some within 0.12 degrees'], par: 28695,
  brief: [
    'Hessa bakes the varnish on her coils in small ovens. Each oven has a sensor that gives 0.01 volts for every degree, so 80 degrees is 0.8 volts. A small chip measures that voltage with a ruler of 1024 steps and gives you the number of the step, 0 to 1023.',
    'You choose the ruler. "supply" is as long as the supply of the works, 5 volts on paper. "inner" is a small source inside the chip. It is INNER volts long and never moves. An oven can be anywhere from 20 to 145 degrees.',
    'For each oven, answer with its temperature. oven.within says how many degrees you may be wrong. One tick is a tenth of a millisecond. The heavy mains cables run beside the sensor wires, and the mains swings fifty times a second.',
  ],
  calls: [
    ['is_open()', 'free', 'True while ovens are still coming or waiting'], ['wait()', '1 tick', 'Sleep until an oven asks'],
    ['take()', '2 ticks', 'The oldest oven. It has .id, .within (degrees) and .due (ticks)'],
    ['read(oven)', '1 tick', 'Measure the sensor once. Gives the step, 0 to 1023, on the ruler in use'],
    ['read_inner()', '1 tick', 'Measure the inner source once, on the ruler in use'],
    ['ruler(name)', '20 ticks', '"supply" or "inner". The night starts with "supply". The same ruler again is free'],
    ['answer(oven, degrees)', '10 ticks', 'Say how hot it is'],
    ['clock()', 'free', 'Ticks since the night began'], ['INNER', 'free', 'The inner source in volts, measured with a good meter'],
  ],
  start: `# One look at each oven.
while is_open():
    wait()
    oven = take()
    step = read(oven)
    volts = step * 5.0 / 1024
    answer(oven, volts * 100)
`,
  setup(r, w) {
    const n = [12, 40, 120][w], w_ = r.world; w_.ov = new Map<Host, Oven>(); w_.by = [] as Oven[]; w_.sup = [] as [number, number][]; w_.ruler = 'supply'; w_.trace = []; w_.done = []; w_.miss = [];
    const kinds = shuffle(Array.from({ length: n }, (_, i) => w === 2 ? ['hot', 'still', 'loud', 'still'][i % 4] : w === 1 ? ['loud', 'loud', 'some'][i % 3] : 'easy'), r.rnd); let t = 40;
    for (const k of kinds) {
      const hot = k === 'hot', T = Math.round(100 * (hot ? within(r, 114, 145) : within(r, 22, w ? 99 : 60))) / 100, ok = w === 0 ? 1 : w === 1 ? .5 : hot ? .6 : k === 'still' ? .12 : .25;
      const o: Oven = { T, ok, hum: k === 'easy' || k === 'still' ? 0 : k === 'some' ? within(r, .2, .5) : within(r, 1.5, 4), ph: r.rnd() * 6.283, sd: k === 'easy' ? .15 : k === 'still' ? .02 : within(r, .3, 1), n: 0, sHum: 0, sSd: 0, top: 0, fine: 0, feel: 0 };
      const l = r.letter(t, t + 900, Math.floor(r.rnd() * 40), { within: new Flt(ok) }, 'oven'); w_.ov.set(l.h, o); w_.by.push(l.h);
      // The heaters pull the supply down. They switch when an oven is opened, not while it is being read.
      const old = w_.sup.length ? w_.sup[w_.sup.length - 1][1] : 5; w_.sup.push([t, w === 0 ? 5 : r.rnd() < .6 ? within(r, w === 1 ? 4.7 : 4.45, 4.95) : old]); t += Math.round(within(r, 500, 1000));
    }
    r.dawn = t + 6000;
  },
  consts: () => ({ INNER: new Flt(INNER) }),
  api: r => {
    const w = r.world, volts = () => { let v = 5; const s = w.sup; w.si ??= 0; while (w.si + 1 < s.length && s[w.si + 1][0] <= r.vm.now) w.si++; if (s.length) v = s[w.si][1]; return v };
    const size = () => w.ruler === 'inner' ? INNER : volts() * (1 + (r.wave ? bell(r, .0006) : 0));
    const code = (v: number, ref: number) => Math.min(TOP, Math.max(0, Math.round(v / ref * 1024)));
    return {
      clock: () => r.vm.now,
      read: (_v, [h]) => {
        r.held(h, 'read'); const o = w.ov.get(h) as Oven; r.spend(1); const hum = o.hum * Math.sin(2 * Math.PI * r.vm.now / CYCLE + o.ph), sd = bell(r, o.sd), c = code((o.T + hum + sd) / 100, size());
        o.n++; o.sHum += hum; o.sSd += sd; if (c === TOP) o.top++; if (w.ruler === 'inner') o.fine++; o.feel = volts();
        w.trace.push([h, c * (w.ruler === 'inner' ? INNER : NOMINAL) / 1024 * 100 - o.T]); if (w.trace.length > 800) w.trace.splice(0, 400); return c;
      },
      read_inner: () => { r.spend(1); return code(INNER, size()) },
      ruler: (_v, [n]) => { if (n !== 'supply' && n !== 'inner') raise('ValueError', 'ruler() needs "supply" or "inner"'); if (n !== w.ruler) { r.spend(20); w.ruler = n } return null },
      answer: (_v, [h, x]) => {
        const l = r.held(h, 'answer'), y = num(x, 'the temperature'), o = w.ov.get(h) as Oven; r.spend(10); const e = y - o.T, id = l.h.at.id;
        const late = r.vm.now > l.due, wrong = !(Math.abs(e) <= o.ok + 1e-9); w.done.push([id, e, o.ok, wrong || late]);
        if (!wrong) { r.deliver(l, l.road); if (late) w.miss.push(`${id} late`); return null }
        const n = Math.max(1, o.n), hum = o.sHum / n, sd = o.sSd / n, mixed = o.fine < o.n; let drift = mixed ? o.T * (NOMINAL / o.feel - 1) : 0; if (Math.abs(e - hum - sd - drift) > Math.abs(e - hum - sd)) drift = 0; // a program that measured the supply does not have this error
        const known = Math.abs(e - hum - sd - drift) < Math.abs(e) / 2, big = Math.max(Math.abs(drift), Math.abs(hum), Math.abs(sd)), mine = o.n === 1 ? 'your one reading' : `your ${o.n} readings`;
        const [tag, why] = !o.n ? ['guess', 'you never read it'] : o.top > o.n / 20 ? ['top step', `${mine} stood on step 1023, the end of the ruler`]
          : known && big === Math.abs(drift) ? ['supply', `the supply was ${f2(o.feel)} volts then, not 5.00`] : known && big === Math.abs(hum) ? ['mains', `${mine} caught the ${hum > 0 ? 'top' : 'bottom'} of the mains swing, ${f2(big)} degrees off`]
          : known ? ['noise', `the wire is noisy, and ${mine} did not average it away`] : mixed && Math.abs(e) < .6 ? ['step size', `one step of the long ruler is ${f2(o.feel / 10.24)} degrees, and you may be wrong by ${o.ok}`] : ['sum', 'the readings were fine, so look at the sum'];
        w.miss.push(`${id} ${tag}`); l.state = 'gone'; r.lost++; r.blame(`oven ${id} was ${f2(o.T)} degrees and you said ${Math.abs(y) < 1e6 ? f2(y) : 'something else'}: ${why}`); r.emit('lost', { road: l.road }); return null;
      },
    };
  },
  view: r => {
    const w = r.world, tr = w.trace as [Host, number][], h = tr.length ? tr[tr.length - 1][0] : null, o = h && w.ov.get(h) as Oven, mine = tr.filter(x => x[0] === h).slice(-400), d = w.done.slice(-12) as [number, number, number, boolean][];
    return [
      { kind: 'line', label: o ? `Oven ${h.at.id}, ${o.n} readings on the ${w.ruler} ruler: degrees above or below the truth` : 'No reading yet', v: mine.filter((_x, i) => i % 5 === 0).map(x => Math.max(-30, Math.min(30, Math.round(x[1] * 100) / 100))).slice(-ROOM) },
      { kind: 'bars', label: 'Your last answers: error in percent of what is allowed. Red is wrong or late', v: d.map(x => Math.min(300, Math.round(100 * Math.abs(x[1]) / x[2]))), limit: 100, max: 200, bad: d.flatMap((x, i) => x[3] ? [i] : []) },
      { kind: 'cells', label: 'The last misses: oven number, and what spoiled it', v: w.miss.slice(-6), bad: w.miss.slice(-6).map((_: string, i: number) => i) },
    ];
  },
  hints: [
    'Look at the row of misses on the board. It names what spoiled each answer: the supply, the mains, the top step, the size of a step. They are different faults, so they need different cures. Print a few readings of one oven, one after another.',
    'Which of your two rulers changes its length during the night? Which one is too short for a hot oven? And if a wave goes up and down fifty times a second, how many ticks is one whole wave? What is the average of a whole wave, and of a quarter of one?',
    'Read again and again for exactly one whole swing of the mains, 200 ticks, and take the average. Use the inner ruler when the oven is cool enough for it. For a hot oven you need the long ruler, but you do not know how long it is today. You can measure something with it whose size you do know.',
    'def average(look):\n    end = clock() + 200\n    total = count = 0\n    while clock() < end:\n        total += look()\n        count += 1\n    return total / count\n\nruler("inner")\nif read(oven) < 1000:\n    step = average(lambda: read(oven))\n    volts = step * INNER / 1024\nelse:\n    ruler("supply")\n    step = average(lambda: read(oven))\n    known = ...    # the inner source, measured with the same long ruler\n    volts = ...    # no need to know the supply at all',
  ],
  card: {
    name: 'Analogue to digital: reference, resolution, averaging',
    plain: 'A converter only compares a voltage with its reference, in a fixed number of steps. If the reference moves, every reading moves. Averaging removes noise, but a regular hum only disappears over whole cycles.',
    work: 'This is the 10-bit converter of an ATmega328P (Arduino Uno) with an LM35 sensor. One step of 5 V is 4.9 mV, one step of its inner 1.1 V source is about 1.1 mV. Measuring the inner source against the supply is how small devices check their own battery. Real converters also have offset and gain errors, and the first readings after a change of reference should be thrown away. Our ruler() waits for you.',
    practise: 'In Python, make a slow value plus 50 Hz hum plus noise, round it to 1024 steps, and plot the error of the average for 5, 10, 15 and 20 ms. Then set the noise to zero and see where the averaging stops helping.',
    say: 'You average 100 samples of a perfectly still signal and the answer is still wrong by a third of a step. Why does a little noise make it better?',
    twist: 'Averages of n readings with random noise get better with the root of n: four times the readings, half the error. How many readings would two more bits of resolution cost? And what if the oven is heating while you average?',
  },
  found: [
    'All the ovens have an honest number beside them now. Hessa held her hand near number nine, said "ninety", and was right to the degree. She looked at the burn afterwards.',
    'On the inside of the chip box is a pencilled table: one line for each clear night, and beside it how bright the Far Light was, in steps. "The ruler was the supply," it says at the bottom. "Do it all again."',
  ],
};

// ---- hold it there ----
/** gm: the real amps for each volt on the gate. log: load and time of every change. q: readings still on their way. */
type Row = { h: Host; want: number; C: number; gm: number; plan: { at: number; amps: number }[]; len: number; v: number; q: number[]; s: number; k: number; out: number; hi: number; lo: number; n: number; flip: number; was: boolean; burnt: boolean };
const DT = 1e-5, DELAY = 4, SETTLE = 150, BAND = .01;

const regulator: Night = {
  id: 'hold-it-there', place: 'network', words: ['Held steady', 'Sagged or shook', 'Changes to come'],
  title: 'Hold it there', job: 'Keep each row of lamps at its voltage', need: [.9, .9, .9], sizes: ['4 rows, a few lamps each', '10 rows, many more lamps', '24 rows, and a very mixed box of transistors'], par: 28, unit: 'millivolts off, on average', score: r => r.world.off / Math.max(1, r.world.offN),
  brief: [
    'Every row of lamps hangs on one large transistor and one capacitor. The transistor puts amps into the capacitor: row.gain amps for each volt of drive. The lamps take amps out. If more goes in than out, the voltage of the row rises.',
    'All night people switch lamps on and off, so the amps change, and nobody tells you. Call step(drive) again and again: it holds that drive, 0 to 10 volts, for STEP seconds, and gives you the voltage of the row as it was DELAY steps ago. After each change you have 150 steps to bring the row back within 1 percent of row.volts, and it must stay there until the next change. At 10 percent too much the whole row burns out.',
    'row.gain is only what the label says. Two transistors out of the same box are never equal. A real one can be up to twice as strong as its label.',
  ],
  calls: [
    ['is_open()', 'free', 'True while there are rows to hold'],
    ['next_row()', '1 tick', 'The next row. It has .id, .volts (to hold), .farads (its capacitor), .gain (amps per volt of drive) and .left (steps to go)'],
    ['step(drive)', '1 tick', 'Hold this drive, 0 to 10, for one step. Gives the measured voltage, DELAY steps old'],
    ['STEP', 'free', 'Seconds in one step: 0.00001'], ['DELAY', 'free', 'How many steps old a measurement is'],
  ],
  start: `# The further the row is from its voltage, the harder we push.
while is_open():
    row = next_row()
    volts = row.volts
    while row.left > 0:
        error = row.volts - volts
        volts = step(5 * error)
`,
  setup(r, w) {
    const n = [4, 10, 24][w], w_ = r.world, rows: Row[] = w_.rows = []; let total = 0;
    const caps = w === 0 ? [1000] : w === 1 ? [470, 1000, 2200] : [220, 470, 1000, 2200, 4700], bag = shuffle(Array.from({ length: n }, (_, i) => caps[i % caps.length]), r.rnd);
    for (let i = 0; i < n; i++) {
      const C = bag[i] * 1e-6, want = w === 0 ? 12 : pick(r, C > 1e-3 ? [5, 12] : [12, 24]), label = w === 0 ? 2 : w === 1 ? pick(r, [2, 3, 4]) : pick(r, C < 6e-4 ? [4, 6, 8] : [1, 2, 3]), gm = label * (w === 2 ? within(r, .9, 2) : within(r, .9, 1.1));
      const most = Math.min(8, .02 * want * C / (DT * DELAY)) * (w === 0 ? .12 : 1), k = [4, 5, 5][w]; let at = 0; const plan = Array.from({ length: k }, (_, j) => { const x = { at, amps: most * (j % 2 ? within(r, .6, 1) : within(r, .1, .3)) }; at += Math.round(within(r, 300, 500)); return x });
      total += k; rows.push({ h: new Host('row', { id: i + 1, volts: new Flt(want), farads: new Flt(C), gain: new Flt(label), left: at }), want, C, gm, plan, len: at, v: want, q: Array(DELAY).fill(want), s: 0, k: -1, out: 0, hi: 0, lo: 0, n: 0, flip: 0, was: false, burnt: false });
    }
    Object.assign(w_, { i: -1, on: null as Row | null, err: [], load: [], give: [], log: [], off: 0, offN: 0 }); r.total = total; r.dawn = rows.reduce((a, x) => a + x.len, 0) * 25 + 4000; r.tray.length = total;
  },
  consts: () => ({ STEP: new Flt(DT), DELAY }),
  api: r => {
    const w = r.world, name = (x: Row) => `${x.h.at.id}: ${Math.round(x.C * 1e6)} uF`;
    const close = (x: Row) => {
      if (x.k < 0 || x.burnt) return; const ok = x.out <= x.n * .05, shook = x.flip > 2; w.log.push([`${name(x)} ${ok ? 'held' : shook ? 'shook' : x.lo > x.hi ? 'sagged' : 'too high'}`, ok]);
      if (ok) r.good++; else { r.late++; r.blame(`row ${x.h.at.id} ${shook ? 'swung up and down and never came to rest' : x.lo > x.hi ? `stayed too low while its lamps took ${f1(x.plan[x.k].amps)} amps` : 'stayed too high'}`) }
      r.emit(ok ? 'send' : 'lost', { road: (x.h.at.id * 7 + x.k) % 40, late: !ok }); r.tray.length = Math.max(0, r.left); x.out = x.hi = x.lo = x.n = x.flip = 0; x.was = false;
    };
    return {
      next_row: () => {
        r.spend(1); if (w.on && w.on.s < w.on.len) raise('RuntimeError', `row ${w.on.h.at.id} still has ${w.on.len - w.on.s} steps to go. Call step(drive) while row.left > 0`);
        const x = w.rows[++w.i] as Row; if (!x) raise('RuntimeError', 'there are no more rows tonight. Check is_open()'); w.on = x; w.err = []; w.load = []; w.give = []; return x.h;
      },
      step: (_v, [d]) => {
        const x = w.on as Row | null, u = num(d, 'the drive'); if (!x) raise('RuntimeError', 'call next_row() before step()'); if (x!.s >= x!.len) raise('RuntimeError', `row ${x!.h.at.id} is finished. Look at row.left`); r.spend(1);
        const y = x!; if (y.k + 1 < y.plan.length && y.plan[y.k + 1].at <= y.s) { close(y); y.k++ }
        const p = y.plan[y.k], amps = y.gm * Math.max(0, Math.min(10, u)), load = y.burnt ? 0 : p.amps; y.v = Math.max(0, y.v + (amps - load * Math.min(1, y.v / (.5 * y.want))) * DT / y.C); y.s++; y.h.at.left = y.len - y.s;
        const e = y.v / y.want - 1; w.off += Math.abs(e) * y.want * 1000; w.offN++; if (y.s - p.at > SETTLE) { y.n++; const bad = Math.abs(e) > BAND; if (bad !== y.was) { y.was = bad; y.flip++ } if (bad) { y.out++; if (e > 0) y.hi++; else y.lo++ } }
        if (y.s % 2) { w.err.push(Math.round(e * 1e4) / 100); w.load.push(load); w.give.push(Math.round(amps * 100) / 100); if (w.err.length > 160) for (const k of ['err', 'load', 'give']) w[k].splice(0, 80) }
        if (e > .1 && !y.burnt) { const left = y.plan.length - y.k; y.burnt = true; r.lost += left; r.tray.length = Math.max(0, r.left); w.log.push([`${name(y)} burnt`, false]); r.blame(`row ${y.h.at.id} went to ${f1(y.v)} volts instead of ${y.want}, and every lamp on it burned out`); r.emit('strike'); r.emit('dark', { road: y.h.at.id * 3 % 40 }) }
        if (y.burnt) { y.s = y.len; y.h.at.left = 0 } else if (y.s >= y.len) close(y);
        y.q.push(y.v); return new Flt(y.q.shift()! + bell(r, .002) * y.want / 12);
      },
    };
  },
  view: r => {
    const w = r.world, x = w.on as Row | null, log = w.log.slice(-8) as [string, boolean][]; return [
      { kind: 'line', label: x ? `Row ${x.h.at.id}: percent above or below its ${x.want} volts. Within 1 is right` : 'No row yet', v: w.err.slice(-ROOM) },
      { kind: 'line', label: 'Amps from the transistor, and behind it the amps that the lamps take', v: w.give.slice(-ROOM), v2: w.load.slice(-ROOM) },
      { kind: 'cells', label: 'The last changes of load: row, capacitor, and how it went', v: log.map(l => l[0]), bad: log.flatMap((l, i) => l[1] ? [] : [i]) },
    ];
  },
  hints: [
    'Watch the top line on the board. When many lamps are on, does it lie flat, but under the zero? Then the push is too weak. Or does it swing up and down? Then the push is too strong. Your start code can do both, on different rows.',
    'The transistor only gives amps while there is an error, so a weak push needs a large error to feed many lamps. Now make it strong. The number you read is DELAY steps old. How far has the row already moved before you see that it moved? Which rows move fastest?',
    'One volt of drive for one step moves the row by row.gain * STEP / row.farads volts. Choose the strength so that the push of DELAY steps repairs less than half of the error you see. Then a transistor of twice its label is still safe. The sag that is left needs something else: a memory. Add up the old errors and let the sum push a little too.',
    'moves = row.gain * STEP / row.farads    # volts per step, for one volt of drive\nstrength = ... / (moves * DELAY)        # how much of the error to repair in one delay\nvolts = row.volts\ntotal = 0\nwhile row.left > 0:\n    error = row.volts - volts\n    total += error\n    volts = step(strength * (error + ... * total))   # a small part of the sum, a few hundredths',
  ],
  card: {
    name: 'Feedback, loop gain and stability',
    plain: 'Measure the output, compare it with what you want, and push against the difference. More gain means less error, until the push arrives too late and feeds the swing. An integrator removes the last error with little gain.',
    work: 'Every voltage regulator and every amplifier does this. With enough loop gain the result depends on two resistors and not on the transistor. The price is stability: here the loop shakes for ever when one step repairs more than about 0.35 of the error it sees four steps late. How far you stay below that is the gain margin, and a factor of two is normal. The output capacitor in a data sheet is part of this loop. Our transistor is a straight line. A real MOSFET is curved, starts at a few volts, and varies as much as ours does.',
    practise: 'Write this loop in 20 lines of Python for one row. Find the gain where it first swings for ever, for a delay of 1, 2, 4 and 8 steps. Then plot that gain against the delay.',
    say: 'A regulator is stable on your desk and rings in the field with other lamps connected. What may have changed in the loop, and what would you measure first?',
    twist: 'A larger capacitor allows more gain and makes every jump smaller. What does it cost when the row is switched on, or when row.volts itself must change quickly?',
  },
  found: [
    'All twenty-four rows stand still, and nobody in the house looks up when the big lathe starts. Hessa says that this is the only praise a regulator ever gets.',
    'The transistor of row nine has three numbers on it, in three hands, each one crossed out. Under them Hessa has written: "Do not ask what it is. Look at what it does."',
  ],
};

// ---- the power cut ----
/** need: steps of work it must still get today (only the pump). jump: extra amps in the first second. */
type Load = { h: Host; name: string; amps: number; jump: number; from: number; to: number; on: boolean; fresh: boolean; dark: number; need: number };
const T10 = 200, START = 15 * 6, EMPTY = 11.89, FULL = 12.65, GUARD = 10.5, BOIL = 14.4, SUNUP = 48, SUNDOWN = 96;
const LIST: [string, number, number, number, number][] = [['medicine', 1.2, 10, 0, 144], ['radio', .5, 0, 0, 144], ['stairs', .7, 8, 102, 42], ['pump', 6, 24, 0, 108], ['workshop', 2.1, 24, 102, 138], ['street', 1.7, 20, 114, 48], ['dryer', 1.4, 18, 114, 54], ['sign', 1, 0, 102, 144]];
const WISHES = ['workshop', 'street', 'dryer', 'sign'];
const hhmm = (s: number) => `${String(Math.floor(s % 144 / 6)).padStart(2, '0')}:${s % 6}0`;

const powercut: Night = {
  id: 'the-power-cut', place: 'yard', storm: .8, boss: true, words: ['Powered', 'Dark', 'To come'], unit: 'wished hours without power',
  title: 'The power cut', job: 'Keep the house alive until the mains comes back', need: [.8, .46, .44], sizes: ['One night, a new battery', '2 nights, a tired battery, a pump', '5 nights, a very old battery, clouds'], par: 103,
  brief: [
    'The mains is gone, and nobody can say for how long. Hessa has one 12 volt battery, one sun panel on the roof, and LOADS that want power, the most important first. The sun is up from 8 to 16. Some days are cloudy.',
    'The first three keep people safe: the cold cupboard for medicine, the radio, and the lamps on the stairs. If one of them is dark for more than 90 minutes in all, you lose. On a warm night the cupboard takes many more amps than on a cold one. Its .amps change every day at 16:00. The others are wishes. Only their hours are counted, and nobody expects all of them. The pump wants load.steps times ten minutes, at any time between midnight and 18:00.',
    'At rest the battery shows 12.65 volts when it is full and 11.89 when it is empty, with a straight line between. While it gives amps, it shows amps * OHMS less. While it takes amps it shows more, and much more when it is almost full. Below 10.5 volts the guard opens: everything goes dark and stays dark until the ten minutes are over.',
    'The panel can push too hard. Above 14.4 volts the battery boils, and every ten minutes of that take 3 percent of its size for good. The number in LABEL is from the day it was new.',
  ],
  calls: [
    ['is_open()', 'free', 'True until the mains comes back'],
    ['look()', '1 tick', 'Measure once: .volts and .amps of the battery (amps below 0 are charging), .sun (amps the panel could give) and .hour (0 to 24)'],
    ['turn_on(load)', '1 tick', 'True if it runs now. A motor or a cold lamp takes load.jump more amps in its first second'],
    ['turn_off(load)', '1 tick', 'Switch it off'],
    ['pause()', '1 tick', 'One second. What has just started runs normally after it'],
    ['panel(percent)', '1 tick', 'How much of the sun panel may charge, 0 to 100. It starts at 100'],
    ['ten_minutes()', '5 ticks', 'Let ten minutes pass'],
    ['LOADS', 'free', 'All loads, the most important first. Each has .name, .amps, .jump, .on, .wanted, and .steps (tens of minutes of work left today, only for the pump)'],
    ['OHMS', 'free', 'The resistance inside the battery, measured this afternoon'], ['LABEL', 'free', 'Ampere-hours of the battery when it was new. One amp for one hour is one ampere-hour'],
  ],
  start: `# Whatever is wanted gets power.
while is_open():
    for load in LOADS:
        if load.wanted and not load.on:
            turn_on(load)
        if load.on and not load.wanted:
            turn_off(load)
    ten_minutes()
`,
  score: r => r.lost / 6,
  setup(r, w) {
    const cap = [100, within(r, 78, 92), within(r, 56, 76)][w], ohms = w ? Math.round(1000 * within(r, w === 1 ? .025 : .03, w === 1 ? .035 : .055)) / 1000 : .02;
    // The first three take what they take. What an old battery can spare beyond them differs a lot, so the wishes grow and shrink with it: every seed is about equally hard.
    const size = w === 2 ? (.85 * cap - 32) / 26 : 1;
    const nights = [1, 2, 5][w], end = START + [102, 246, 678][w], w_ = r.world, cloud = w === 2 ? pick(r, [[1, .6, 1, .65, 1], [1, .6, 1, 1, 1], [.65, 1, 1, .6, 1], [1, 1, .6, 1, 1]]) : [1, 1];
    // The cold cupboard takes few amps on a cold night and many on a warm one. A cloudy day is never followed by the warmest nights.
    let warm = [1.2]; if (w) do warm = shuffle(w === 1 ? [.6, 1.8] : [.1, .2, .5, 1.6, 2], r.rnd); while (cloud.some((c, i) => c < 1 && warm[i + 1] > .5));
    const list: Load[] = LIST.filter(x => w || !['pump', 'street'].includes(x[0])).map(([name, a, jump, from, to]) => { const amps = WISHES.includes(name) ? Math.round(a * size * 10) / 10 : a; return { h: new Host('load', { name, amps: new Flt(amps), jump: new Flt(jump), on: false, wanted: false, steps: 0 }), name, amps, jump, from, to, on: false, fresh: false, dark: 0, need: 0 } });
    const sun = Array.from({ length: end + 2 }, (_, s) => { const d = s % 144; return d <= SUNUP || d >= SUNDOWN ? 0 : [22, 30, 34][w] * Math.sin(Math.PI * (d - SUNUP) / (SUNDOWN - SUNUP)) * (s < 144 ? 1 : cloud[Math.floor(s / 144) - 1] ?? 1) * within(r, .9, 1.05) });
    Object.assign(w_, { list, sun, warm, s: START, end, cap, ohms, soc: w === 0 ? 1 : .9, panel: 100, shut: false, log: [], hist: [], browns: 0, boiled: 0, by: new Map(list.map(l => [l.h, l])) });
    // Everything that will be wanted is counted before the night begins.
    let n = 0; for (let s = START; s < end; s++) for (const l of list.slice(3)) if (l.name !== 'pump' && wants(l, s)) n++; for (let d = 1; d <= nights; d++) if (w && d < nights) n += 12; r.total = n; r.dawn = (end - START + 20) * T10 * 20; dress(r); r.tray.length = n;
  },
  consts: r => ({ LOADS: new Tuple(r.world.list.map((l: Load) => l.h)), OHMS: new Flt(r.world.ohms), LABEL: 100 }),
  api: r => {
    const w = r.world, of = (h: Val, f: string) => (w.by.get(h) as Load) ?? raise('TypeError', `${f}() needs one of LOADS`);
    /** The guard: opens when the battery cannot hold 10.5 volts, and closes again after ten minutes. */
    const guard = (why: string) => { if (volts(r) >= GUARD) return false; w.shut = true; w.browns++; for (const l of w.list) { l.on = l.fresh = false; l.h.at.on = false } w.log.push(`${hhmm(w.s)} ${why}`); r.emit('dark', { road: w.browns % 40 }); return true };
    return {
      look: () => { r.spend(1); return new Host('reading', { volts: new Flt(volts(r) + bell(r, .02)), amps: new Flt(amps(r) + bell(r, .05)), sun: new Flt(w.sun[w.s]), hour: new Flt(w.s % 144 / 6) }) },
      turn_on: (_v, [h]) => {
        const l = of(h, 'turn_on'); r.spend(1); if (w.shut) return false; if (l.on) return true; l.on = l.h.at.on = true; l.fresh = l.jump > 0; const j = w.list.filter((x: Load) => x.fresh), v = volts(r);
        if (guard(j.length > 1 ? `${j.length} starts` : j.length ? `${l.name} start` : 'too empty')) { r.blame(j.length ? `at ${hhmm(w.s)} ${j.map((x: Load) => x.name).join(', ')} started in the same second, and the battery fell to ${f1(v)} volts. The guard cut everything` : `at ${hhmm(w.s)} the battery was too empty for one more load. The guard cut everything`); return false } r.emit('light', { road: w.list.indexOf(l) * 5 }); return true;
      },
      turn_off: (_v, [h]) => { const l = of(h, 'turn_off'); r.spend(1); l.on = l.fresh = l.h.at.on = false; return null },
      pause: () => { r.spend(1); for (const l of w.list) l.fresh = false; return null },
      panel: (_v, [p]) => { const x = num(p, 'panel() percent'); if (x < 0 || x > 100) raise('ValueError', `panel() goes from 0 to 100, not ${x}`); r.spend(1); w.panel = x; return null },
      ten_minutes: () => {
        r.spend(5); for (const l of w.list) l.fresh = false; const s = w.s;
        if (!w.shut && guard('empty')) r.blame(`at ${hhmm(s)} the battery was empty, and the guard cut everything`);
        const v = volts(r), a = amps(r); if (v > BOIL) { w.boiled++; w.cap *= .97; if (w.boiled % 6 === 1) w.log.push(`${hhmm(s)} boiled`); if (w.boiled === 1) r.blame(`at ${hhmm(s)} the sun pushed the battery to ${f1(v)} volts. Above 14.4 it boils and holds less for ever`) }
        w.soc = Math.max(0, Math.min(1, w.soc - a / 6 / w.cap)); let good = 0, bad = 0;
        w.list.forEach((l: Load, i: number) => { const want = l.name === 'pump' ? l.need > 0 : wants(l, s); if (l.name === 'pump') { if (l.on && want) { l.need--; good++ } if ((s + 1) % 144 === l.to && l.need) { bad += l.need; l.need = 0; w.log.push(`${hhmm(s)} no water`) } } else if (want) { if (i < 3) { if (!l.on && ++l.dark === 10) { w.log.push(`${hhmm(s)} ${l.name}`); r.blame(`at ${hhmm(s)} ${l.name} had been without power for 100 minutes in all`) } } else if (l.on) good++; else bad++ } });
        r.good += good; r.lost += bad; w.hist.push([Math.round(w.soc * 100), Math.round(100 * reserve(r))]); if (w.hist.length > 160) w.hist.splice(0, 80);
        if (s % 6 === 0) { for (let i = 0; i < 3; i++) r.emit(i < 3 * bad / Math.max(1, good + bad) ? 'lost' : 'send', { road: (s + i * 13) % 40 }) }
        w.shut = false; w.s++; const end = (w.s - START) * T10 - r.vm.now; if (end > 0) { r.waited += end; r.vm.sleep(end) } dress(r); r.tray.length = Math.max(0, r.left); return null;
      },
    };
  },
  judge: r => { const l = (r.world.list as Load[]).slice(0, 3).sort((a, b) => b.dark - a.dark)[0]; return l.dark > 9 ? `${l.name} was dark for ${l.dark * 10} minutes, and 90 are allowed` : '' },
  view: r => {
    const w = r.world, list = w.list as Load[]; return [
      { kind: 'line', label: `Battery percent, day ${Math.floor(w.s / 144) + 1}, ${hhmm(w.s)}. Behind it: what the first three need until the sun helps`, v: w.hist.map((x: number[]) => x[0]).slice(-ROOM), v2: w.hist.map((x: number[]) => x[1]).slice(-ROOM), max: 100 },
      { kind: 'cells', label: `Marked: has power. Red: wanted and dark. Battery at ${f1(volts(r))} volts, guard at 10.5`, v: list.map(l => l.name), mark: list.flatMap((l, i) => l.on ? [i] : []), bad: list.flatMap((l, i) => l.h.at.wanted && !l.on && l.name !== 'pump' ? [i] : []) },
      { kind: 'cells', label: `Guard opened ${w.browns} times. Boiled ${w.boiled * 10} minutes. It holds ${Math.round(w.cap)} Ah now`, v: w.log.slice(-6), bad: w.log.slice(-6).map((_: string, i: number) => i) },
    ];
  },
  hints: [
    'Read the last row of the board. "3 starts" means that three things started in the same second and pulled the battery under 10.5 volts. What happens ten minutes later, when the guard closes and your code finds everything dark again?',
    'With pause() between the starts the house gets through the evening. Then the battery is empty at four in the morning, and the medicine is warm. How many ampere-hours do the first three need from now until the sun comes? How full is the battery really, when its volts sag under every load? And how much does "full" mean in a battery this old?',
    'Add the sag back: volts + amps * OHMS is what the battery would show at rest, and between 11.89 and 12.65 that is its charge. By day, switch the panel off for a look. Now the size: if ten ampere-hours went out and the charge fell from 0.9 to 0.7, how much does the whole battery hold? Keep back what the first three need until morning, and give the wishes only what lies above it. Pump water while the sun pays for it. And watch the 14.4 volts at noon.',
    'def charge():            # 0 to 1, honest at any load\n    panel(0)\n    now = [look() for i in range(10)]    # one look is a little noisy\n    panel(100)\n    return ...\n\n# each night, from sunset on:\nout += look().amps / 6                   # ampere-hours in ten minutes\nsize = out / ...                         # once the charge has fallen by 0.1\n\nneed = hours * ...                       # the first three, until half past eight\nfor i, load in enumerate(LOADS):\n    may = load.wanted and (i < 3 or charge() * size > need + 6)\n    # the pump: only while the sun is strong\n    # turn off what may not run. Turn on what may, one by one, with pause(),\n    # and only if volts - (load.amps + load.jump) * OHMS stays over 10.5\n\n# then turn the panel down, step by step, until look().volts is under 14.2\nten_minutes()',
  ],
  card: {
    name: 'Energy budget, load shedding and brown-out',
    plain: 'Measure what is really in the store, keep back what the important things need until the next charge, and spend only the rest. Switch things on one after another, because the start costs more than the running.',
    work: 'Radio masts, ships, satellites and server rooms on batteries live by these rules. After a blackout, power companies bring the streets back one by one for the same reason. The model is simple: a real lead battery needs hours of rest before its voltage tells the truth, gives back only about 85 percent of what you put in, and wears out fast if you empty it often. Boiling ruins ours within hours, a real one within days or weeks. Counting what goes out and comparing it with the resting voltage is how the chip in a laptop or a phone learns the true size of its ageing battery. In most lithium batteries the voltage hardly moves in the middle, so the counting matters even more. Even a 12 volt battery can melt a spanner, and a boiling one gives off hydrogen. Mains voltage kills: leave it to an electrician.',
    practise: 'Take a sensor board with a 2,000 mAh battery. Write down the current of each part, asleep and awake, and how long each is awake in an hour. How many days does it live? Then find the one part that decides the answer.',
    say: 'Your device restarts again and again when the battery is at 30 percent, but never when it is on the bench supply. What do you think is happening, and how do you prove it?',
    twist: 'Tomorrow it will be cloudy with a chance of 40 percent. How much more do you keep back tonight? What does it cost if you are wrong in each direction?',
  },
  found: [
    'On the sixth morning the mains came back, and nobody noticed for ten minutes, because the lamps on the stairs had never gone out. Hessa put both hands round the battery, as if it were a sleeping cat, and thanked it.',
    'With the whole of Lowmere dark, the Far Light had never been so clear. Hessa stood on the roof all night with a pencil and wrote down one mark for each blink. She has only the beginning, and she is sure of it.',
    'The first word is WE.',
  ],
};
const wants = (l: Load, s: number) => { const d = s % 144; return l.from < l.to ? d >= l.from && d < l.to : d >= l.from || d < l.to };
/** Updates what the player reads on each load. The pump gets its work at midnight. */
const dress = (r: Run) => { const w = r.world, cold = w.list[0] as Load; if (w.s === START || w.s % 144 === SUNDOWN) cold.h.at.amps = new Flt(cold.amps = w.warm[Math.min(w.warm.length - 1, Math.floor(w.s / 144))]); for (const l of w.list as Load[]) { if (l.name === 'pump') { if (w.s % 144 === 0 && w.s + 108 <= w.end) l.need = 12; l.h.at.steps = l.need; l.h.at.wanted = l.need > 0 } else l.h.at.wanted = wants(l, w.s) } };
const amps = (r: Run) => { const w = r.world; return (w.list as Load[]).reduce((a, l) => a + (l.on ? l.amps : 0) + (l.on && l.fresh ? l.jump : 0), 0) - w.sun[w.s] * w.panel / 100 };
/** The voltage at the poles: what the charge gives, less what the resistance inside takes. Close to full, a battery takes amps badly and its voltage climbs. */
const volts = (r: Run) => { const w = r.world, a = amps(r), rest = EMPTY + (FULL - EMPTY) * w.soc - Math.max(0, .1 - w.soc) * 15; return rest - a * w.ohms + (a < 0 ? -a * .2 * Math.max(0, w.soc - .7) / .3 : 0) };
/** What the three important loads still need until the sun is strong enough, as a part of the battery, for the board. */
const reserve = (r: Run) => { const d = r.world.s % 144, h = d < SUNUP + 6 ? SUNUP + 6 - d : d >= SUNDOWN - 6 ? 144 + SUNUP + 6 - d : 0; return Math.min(1, h / 6 * (r.world.list as Load[]).slice(0, 3).reduce((a, l) => a + l.amps, 0) / r.world.cap) };
export const voltB: Night[] = [steps,regulator,powercut];
