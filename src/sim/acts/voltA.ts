import { raise, Tuple, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { VILLAGES, shuffle, gap, num, Flt, Host, W } from '../kit.ts';

const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** Rounds to n digits that matter: 0.012345 -> 0.0123 */
const sig = (x: number, n = 3) => x ? +x.toPrecision(n) : 0;
const big = (x: number) => x >= 1e6 ? sig(x / 1e6) + 'M' : x >= 1e3 ? sig(x / 1e3) + 'k' : String(sig(x));
/** A number from the player between two bounds, with a clear error. */
const within = (x: Val, what: string, lo: number, hi: number, unit: string) => { const v = num(x, what); if (v < lo || v > hi) raise('ValueError', `${what} must be between ${lo} and ${hi} ${unit}, not ${v}`); return v };
/** Where x lies between lo (0) and hi (100), counted in factors, not in steps. */
const spot = (x: number, lo: number, hi: number) => 100 * Math.log(Math.max(x, 1e-9) / lo) / Math.log(hi / lo);

// ---------- just-enough ----------
/** The resistors a drawer really holds: the E12 row, and the usual sizes for heat. Pence for each size. */
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82], SIZES = [.25, .5, 1, 2, 5, 10], PENCE = [1, 2, 3, 5, 10, 16];
const usual = (x: number) => { const d = 10 ** (Math.floor(Math.log10(x)) - 1), m = x / d, row = [...E12, 100]; return row.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a) * d };
type Lamp = { l: any; drop: number; least: number; most: number; until: number; R: number; W: number; I: number };
type Rack = { h: Host; name: string; tool: string; E: number; inner: number; limit: number; Rt: number; on: boolean; flips: number[]; hung: Lamp[]; hist: number[]; V: number };
const TOOLS = [['grinding bench', 'grinder'], ['kiln wall', 'kiln fan'], ['long table', 'lathe'], ['wire room', 'winder'], ['cutting corner', 'saw'], ['back cellar', 'pump']];

// ---------- half-of-it ----------
const RAIL = 5, STEP = RAIL / 256, OFF = .04;

// ---------- slow-to-fill ----------
const SUPPLY = 360, NEAR = .06, MS = 10;
/** When a bell cord rings: contact times in ms (on, off, on, ...) through a resistor and capacitor. It rings at two thirds and is ready again under one third. */
const rings = (segs: number[], rc: number) => { let v = 0, t = 0, armed = true; const out: number[] = []; segs.forEach((d, i) => { const goal = i % 2 ? 0 : 1, end = goal + (v - goal) * Math.exp(-d / rc); if (goal && armed && end >= 2 / 3) { out.push(t + rc * Math.log((1 - v) * 3)); armed = false } if (!goal && end < 1 / 3) armed = true; v = end; t += d }); return out };

// ---------- small-hand ----------
const PIN = 5, BASE = .7, HAND = 20, VOLTS = 24, STAND = 60, BITE = 100, HOT = 150, TICK = 100;

export const voltA: Night[] = [
  {
    id: 'just-enough', place: 'yard', words: ['Still glowing', 'Burnt or too dim', 'Not judged yet'],
    title: 'Just enough', job: 'Hang every lamp so that it glows and does not burn', need: [1, .9, .9], sizes: ['8 lamps', '80 lamps', '400 lamps'], par: 830,
    brief: ['The coast. The harbour city of Lowmere went quiet long ago, but in its lamp works the machines still run. Hessa Brandt shakes your hand. Two of her fingers are in bandages. "Hot parts look exactly like cold parts," she says.',
      'Each lamp hangs on a rack, and the rack is fed by old batteries through long wires. Between rack and lamp goes one resistor. It decides how many amps flow. Under lamp.least amps, nobody sees the lamp. Over lamp.most, it burns. Every lamp also keeps lamp.drop volts for itself, and only the rest pushes amps through your resistor.',
      'A lamp hangs for a good while, and it must be right all that time. The big tools on the same rack start and stop whenever they like. rack.limit is the most amps that all things on a rack ever take together. A resistor also gets hot: its volts times its amps are its watts. If that is more than its size, it smokes. Bigger sizes cost more, and you have BUDGET pence.'],
    calls: [...W, ['lamp.drop, lamp.least, lamp.best, lamp.most', 'part of the lamp', 'The volts it keeps, and its amps: too dim, good, burning'], ['lamp.rack.name, lamp.rack.limit', 'part of the lamp', 'Which rack, and the most amps it ever has to give, in all'], ['read(rack, ohms=None)', '5 ticks', 'Meter on the rack. Returns (volts, amps) right now. With ohms, a test resistor hangs on the rack too while you read'], ['hang(lamp, ohms, watts)', '10 ticks', 'Hang the lamp. You get the nearest usual resistor (10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82, 100...), up to 5% off, and the next size up for the watts (10 is the biggest). Returns the amps now'], ['BUDGET', 'free', 'Pence for resistors. Sizes 0.25, 0.5, 1, 2, 5 and 10 watts cost 1, 2, 3, 5, 10 and 16']],
    start: `# amps = volts / ohms, so ohms = volts / amps
while is_open():
    wait()
    lamp = take()
    volts, amps = read(lamp.rack)
    hang(lamp, volts / lamp.best, 0.25)
`,
    setup(r, w) {
      const n = [8, 80, 400][w], k = [1, 3, 6][w], life = [3000, 4000, 4000][w], g = [500, 170, 85][w], end = n * g, names = shuffle(TOOLS.slice(), r.rnd);
      const racks: Rack[] = Array.from({ length: k }, (_, i) => {
        const E = w ? [12.6, 25.5, 5.6][i % 3] * between(r, .98, 1.04) : 12.6, limit = w ? Math.round(between(r, 5, 8) * 10) / 10 : 2, inner = E * [.004, .04, i % 2 ? between(r, .07, .1) : between(r, .19, .25)][w] / limit, tool = .88 * limit, flips: number[] = [];
        if (w) for (let t = gap(r, 700); t < end + life * 2; t += between(r, .2, .42) * life) flips.push(Math.round(t));
        return { h: new Host('rack', { name: names[i][0], limit: new Flt(limit) }), name: names[i][0], tool: names[i][1], E, inner, limit, Rt: (E - tool * inner) / tool, on: false, flips, hung: [], hist: [], V: E };
      });
      const busy = racks.map(() => [] as number[]), lamps = new Map<any, Lamp>(); let t = 0, pence = 0;
      for (let i = 0; i < n; i++) {
        const q = Math.floor(r.rnd() * k), a = racks[q], f = t / end, E = a.E * (w === 2 ? 1 - .05 * f : 1), inner = a.inner * (w === 2 ? 1 + .2 * f : 1), low = E - a.limit * inner; busy[q] = busy[q].filter(x => x > t);
        const heavy = w > 0 && busy[q].length < 2 && r.rnd() < .3, most = sig(heavy ? between(r, .15, .3) : between(r, .02, .03)); if (heavy) busy[q].push(t + life + 1500);
        const s = between(r, 2.3, 3), drop = Math.round(10 * (!w || r.rnd() < .25 ? 2 : w === 1 ? E * between(r, .55, .66) : (s * low - E) / (s - 1))) / 10;
        const swing = (E - drop) / (low - drop), wide = w === 2 ? 1.55 * swing : w ? 2.4 : 3.75, least = sig(most / wide), best = sig(Math.sqrt(least * most));
        const mid = Math.sqrt((E - drop) / most * (low - drop) / least), heat = 2 * (E - drop) ** 2 / mid; pence += PENCE[Math.max(0, SIZES.findIndex(x => x >= heat))];
        const l = r.letter(t, t + 2500, Math.floor(r.rnd() * 40), { drop: new Flt(drop), least: new Flt(least), best: new Flt(best), most: new Flt(most), rack: a.h }, 'lamp'); delete l.h.at.due;
        lamps.set(l, { l, drop, least, most, until: 0, R: 0, W: 0, I: 0 }); t += 1 + gap(r, g);
      }
      r.dawn = Math.round(t + life * 3 + 20000); r.world = { racks, by: new Map(racks.map(a => [a.h, a])), lamps, life, end, now: 0, focus: racks[0], fails: [] as string[], gone: [] as number[], pence: 0, budget: Math.ceil(pence * 1.7 + 4), wide: w === 2 };
    },
    consts: r => ({ BUDGET: r.world.budget }),
    api: r => {
      /** Volts on a rack: a battery behind its own resistance, the tool, and every lamp that has enough volts to conduct. */
      const solve = (a: Rack, t: number, test = Infinity) => {
        const f = r.world.wide ? clamp(t / r.world.end, 0, 1) : 0, E = a.E * (1 - .05 * f), inner = a.inner * (1 + .2 * f); let V = E;
        for (let i = 0; i < 6; i++) { let up = E, down = 1 + inner / test + (a.on ? inner / a.Rt : 0); for (const x of a.hung) if (V > x.drop) { up += inner * x.drop / x.R; down += inner / x.R } const n = up / down; if (Math.abs(n - V) < 1e-9) break; V = n } return { V, I: (E - V) / inner };
      };
      const drop = (a: Rack, x: Lamp, how: string, why: string) => { a.hung.splice(a.hung.indexOf(x), 1); x.l.state = 'gone'; const s = r.world; if (!how) { r.good++; r.emit('send', { road: x.l.road, late: false }); return } r.lost++; s.focus = a; keep(s.fails, how, 8); keep(s.gone, spot(x.I, x.least, x.most), 8); r.blame(why); r.emit('lost', { road: x.l.road }) };
      const settle = (a: Rack, t: number) => {
        for (let again = true; again;) {
          again = false; const { V } = solve(a, t); a.V = V;
          for (const x of a.hung.slice()) {
            x.I = Math.max(0, V - x.drop) / x.R; const id = x.l.h.at.id, heat = x.I * x.I * x.R, v = sig(V);
            if (x.I > x.most) drop(a, x, `burnt ${v}V`, `lamp ${id} burnt: the rack rose to ${v} volts, and ${sig(x.I)} amps went through a lamp that stands ${x.most}`);
            else if (heat > x.W) drop(a, x, `smoke ${sig(heat)}W`, `the resistor of lamp ${id} smoked: it had to turn ${sig(heat)} watts into heat and was made for ${x.W}`);
            else if (x.I < x.least) drop(a, x, `dim ${v}V`, `lamp ${id} went dark: the rack sagged to ${v} volts, and only ${sig(x.I)} amps were left. It needs ${x.least}`);
            else continue; again = true;
          }
        } keep(a.hist, sig(a.V, 4), 60);
      };
      const look = () => {
        const s = r.world, now = r.vm.now;
        for (; ;) { // the next thing that happens on any rack: a tool starts or stops, or a lamp has hung long enough
          let at = now + 1, who: Rack | null = null, x: Lamp | null = null;
          for (const a of s.racks as Rack[]) { if (a.flips.length && a.flips[0] < at) { at = a.flips[0]; who = a; x = null } for (const y of a.hung) if (y.until < at) { at = y.until; who = a; x = y } }
          if (!who) break; if (x) { settle(who, at); if (who.hung.includes(x)) drop(who, x, '', '') } else { who.flips.shift(); who.on = !who.on } settle(who, at);
        }
      };
      const rack = (h: Val, f: string): Rack => r.world.by.get(h) ?? raise('TypeError', `${f}() needs a rack, such as lamp.rack, not ${typeName(h ?? null)}`);
      return {
        wait: () => { r.spend(1); look(); while (!r.tray.length && r.left > 0) { const s = r.world, t = Math.min(r.L[r.nextL]?.at ?? Infinity, ...s.racks.flatMap((a: Rack) => a.hung.map(x => x.until))); if (t === Infinity) break; const d = Math.max(1, t - r.vm.now); r.waited += d; r.vm.sleep(d); r.sync(); look() } return null },
        read: (_v, [h, x]) => { const a = rack(h, 'read'), test = x == null ? Infinity : within(x, 'the test resistor', .1, 1e9, 'ohms'); r.spend(5); look(); const { V, I } = solve(a, r.vm.now, test); return new Tuple([new Flt(sig(V, 6)), new Flt(sig(I, 6))]) },
        hang: (_v, [h, o, p]) => {
          const l = r.held(h, 'hang'), x: Lamp = r.world.lamps.get(l), a: Rack = r.world.by.get(l.h.at.rack), ohms = within(o, 'the resistor', 1, 1e7, 'ohms'), watts = within(p, 'the size', 0, 1e6, 'watts'); r.spend(10); look();
          const i = SIZES.findIndex(q => q >= Math.min(watts, 10)); x.R = usual(ohms) * between(r, .95, 1.05); x.W = SIZES[i]; x.until = r.vm.now + r.world.life; r.world.pence += PENCE[i]; l.state = 'far'; a.hung.push(x); r.emit('light', { road: l.road }); r.world.focus = a; settle(a, r.vm.now); return new Flt(sig(x.I, 4));
        },
      };
    },
    judge: r => r.world.pence > r.world.budget ? `the resistors cost ${r.world.pence} pence, and you had ${r.world.budget}` : '',
    score: r => r.world.pence, unit: 'pence for resistors',
    view: r => {
      const s = r.world, a: Rack = s.focus, hung = s.racks.flatMap((q: Rack) => q.hung).slice(0, 44), v = [...s.gone, ...hung.map((x: Lamp) => spot(x.I, x.least, x.most))].map((x: number) => Math.round(clamp(x, -40, 160)));
      return [
        { kind: 'line', label: `Volts on the ${a.name}. They sag when the ${a.tool} runs, and rise again when it stops`, v: a.hist.slice() },
        { kind: 'bars', label: 'Light of each lamp. Below 0 is too dim to see, above 100 burns. Red: the last ones you lost', v, limit: 100, max: 120, bad: s.gone.map((_: number, i: number) => i) },
        { kind: 'cells', label: `Why you lost them, newest last. Resistors so far: ${s.pence} of ${s.budget} pence`, v: s.fails.length ? s.fails.slice() : ['none yet'], bad: s.fails.map((_: string, i: number) => i) },
      ];
    },
    hints: ['Read the last panel. Some lamps go dark, some burn, some resistors smoke. Then look at the volts of the rack at that moment. Were they the volts you measured?',
      'First the lamp: it keeps lamp.drop for itself. How many volts are left for the resistor? Then the rack: you measured it at one moment, but the lamp hangs there for hours. What are the highest and the lowest volts it will ever see?',
      'A battery behaves like a perfect one with a small hidden resistor inside. Every amp that anybody takes costs some volts in there. Read the rack twice, once with a test resistor of 10 ohms: how many volts did you lose for how many amps? Now you can say what the rack shows with no load at all, and with rack.limit. The lamp must not burn at the first and must not go dark at the second.',
      `v1, a1 = read(rack)
v2, a2 = read(rack, 10)
inner = (v1 - v2) / (a2 - a1)     # volts lost for each amp
high = ...                        # nobody takes anything
low = ...                         # everybody runs at once
smallest = (high - lamp.drop) / lamp.most
largest = (low - lamp.drop) / ...
# Any ohms between the two will do. Which one is safest,
# if the drawer is 10% coarse and 5% wrong?
# watts = volts across the resistor * amps, at the worst moment`],
    card: { name: 'Ohm\'s law, internal resistance and worst-case design', plain: 'Volts divided by ohms gives amps, but only the volts that are really across the resistor count. And you design for the worst moments, not for the moment when you measured.', work: 'This is the first calculation on nearly every circuit board. The same thinking is everywhere: a server slows down when its neighbours are busy, so you size it for both ends. The lamp is an LED, or a chain of them. Simplified tonight: a real LED does not keep exactly the same volts, it changes with current and warmth. So good lamp drivers hold the current steady instead of the voltage. A rule of thumb is to buy a resistor for twice the watts you expect. Real parts burn fingers long before they smoke. Never try this with mains voltage.', practise: 'On paper: a white LED (3.1 volts, 20 mA) on a USB plug of 5 volts. Which resistor from the E12 row, and how many watts? Then again for 4.4 volts at the end of a long cable.', say: 'An LED strip is fine on the bench and dim in the car when the engine is off. When the engine runs, it burns out. Explain both with one formula.', twist: 'Feed the same lamp from 24 volts instead of 12. The light changes much less when the rack sags by the same 2 volts. Why? And what does that comfort cost you?' },
    found: ['By morning the yard is bright. Hessa holds up one burnt lamp and looks at it with affection. "This one taught you something," she says, and puts it on a shelf with a few hundred others.', 'Far out on the water another light goes on and off, slow and regular. "The Far Light," says Hessa. "Every clear night. Nobody here can read it." She blows on her fingers and goes back to work.'],
  },
  {
    id: 'half-of-it', place: 'office', words: ['Close enough', 'Wrong or late', 'On the table'],
    title: 'The meter in the way', job: 'Find out how many ohms each sensor has', need: [1, .94, .94], sizes: ['8 sensors', '100 sensors', '700 sensors'], par: 52988,
    brief: ['The kilns of the lamp works are full of little sensors. When the warmth changes, their ohms change. Hessa needs the ohms of each one, within 4 percent. But her meters can only read volts.',
      'So you make a chain: a rail of 5 volts, then a box with a dial, then the sensor, then the ground. You choose the ohms on the box. The same amps flow through both, so they share the 5 volts. The meter sits in the middle and shows what is left for the sensor. It shows it in 256 steps of about 0.02 volts.',
      'There are several meters on the tables. All of them were found in drawers, and some are very old. Now and then one breaks and Hessa brings another. "They are all correct," she says. "I checked. What they say is always true."'],
    calls: [...W, ['letter.sensor', 'part of the letter', 'The sensor to measure'], ['letter.meter', 'part of the letter', 'The meter on that table. letter.meter.name is written on its back'], ['probe(meter, ohms, sensor=None)', '30 ticks', 'Set the box to these ohms (1 to 1,000,000,000) and read the volts in the middle. Without a sensor, only the meter hangs there'], ['answer(letter, ohms)', '10 ticks', 'Tell Hessa the ohms of the sensor, before letter.due']],
    start: `# The box and the sensor share the 5 volts.
BOX = 10000
while is_open():
    wait()
    letter = take()
    volts = probe(letter.meter, BOX, letter.sensor)
    amps = (5 - volts) / BOX
    answer(letter, volts / amps)
`,
    setup(r, w) {
      const n = [8, 100, 700][w], tables = [1, 2, 3][w], g = 170, names = shuffle('Old Tom,Greta,The Duke,Number 9,Patience,Brass Nell,Ivo,The Twin,Oyster,Little Max,Cousin,Pepper'.split(','), r.rnd); let t = 0;
      const fresh = () => { const h = new Host('meter', { name: names.shift() ?? 'Spare' }); r.world.meters.set(h, w < 2 ? 1e7 : 10 ** between(r, 5, 6)); return h };
      r.world = { meters: new Map(), ohms: new Map(), last: null, volts: [] as number[], off: [] as number[] }; const on = Array.from({ length: tables }, fresh), swap = w === 2 ? [.2, .35, .5, .65, .8].map(x => Math.floor(x * n)) : [];
      for (let i = 0; i < n; i++) {
        if (swap.includes(i)) on[swap.indexOf(i) % tables] = fresh(); const m = pick(r, on), inside = r.world.meters.get(m), top = w === 2 ? inside * .7 : 2e5;
        const R = !w ? 10 ** between(r, 3.6, 4.5) : r.rnd() < (w === 2 ? .5 : .3) ? 10 ** between(r, Math.log10(top) - .9, Math.log10(top)) : 10 ** between(r, w === 2 ? 1.6 : 2, Math.log10(top)), h = new Host('sensor', { id: i + 1 }); r.world.ohms.set(h, R);
        r.letter(t, t + [6000, 2500, 2500][w], Math.floor(r.rnd() * 40), { sensor: h, meter: m }); t += 1 + gap(r, g);
      } r.dawn = t + 8000;
    },
    api: r => ({
      probe: (_v, [m, o, s]) => {
        const w = r.world, inside = w.meters.get(m) ?? raise('TypeError', `probe() needs a meter first, such as letter.meter, not ${typeName(m ?? null)}`), R = s == null ? Infinity : w.ohms.get(s) ?? raise('TypeError', `the third value must be a sensor, such as letter.sensor, not ${typeName(s)}`), box = within(o, 'the box', 1, 1e9, 'ohms'); r.spend(30);
        const both = 1 / (1 / inside + 1 / R), v = clamp(Math.round(RAIL * both / (box + both) / STEP), 0, 255) * STEP; w.last = { name: m.at.name, box, R, v, share: both / inside }; keep(w.volts, v, 40); return new Flt(v);
      },
      answer: (_v, [h, x]) => {
        const l = r.held(h, 'answer'), w = r.world, R = w.ohms.get(l.h.at.sensor), y = num(x, 'the ohms'), off = Math.min(9.99, Math.abs(y - R) / R); r.spend(10); keep(w.off, Math.round(1000 * off) / 10, 40);
        if (off <= OFF) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`sensor ${l.h.at.sensor.at.id} has ${big(R)} ohms, and you said ${Number.isFinite(y) ? (y < 0 ? '-' : '') + big(Math.abs(y)) : 'infinity'}`); r.emit('lost', { road: l.road }) } return null;
      },
    }),
    view: r => {
      const w = r.world, a = w.last; if (!a) return [{ kind: 'cells', label: 'Nothing has been measured yet', v: [null] }];
      const alone = a.R === Infinity, share = Math.round(100 * a.share), bad = !alone && a.share > .03;
      return [
        { kind: 'graph', label: alone ? `The last chain had no sensor. All the current went through the meter ${a.name}` : `The last chain. ${share} of every 100 parts of the current went through the meter, not the sensor`,
          nodes: [{ x: .3, y: .04, name: '5 V' }, { x: .3, y: .27, name: `box ${big(a.box)}`, s: 1 }, { x: .3, y: .5, name: `${a.v.toFixed(2)} V`, s: 2 }, { x: .3, y: .74, name: alone ? 'no sensor' : 'sensor', s: alone ? 0 : 1 }, { x: .3, y: .97, name: '0 V' }, { x: .78, y: .74, name: a.name, s: bad ? 3 : 1 }],
          edges: [{ a: 0, b: 1, s: 2 }, { a: 1, b: 2, s: 2 }, { a: 2, b: 3, s: alone ? 0 : 2 }, { a: 3, b: 4, s: alone ? 0 : 2 }, { a: 2, b: 5, s: bad ? 3 : 1 }, { a: 5, b: 4, s: bad ? 3 : 1 }] },
        { kind: 'bars', label: 'The last readings in volts. Near 0 or 5, one step of the meter is a big error. The line is half', v: w.volts.map((x: number) => Math.round(x * 100) / 100), max: RAIL, limit: RAIL / 2, bad: w.volts.flatMap((x: number, i: number) => x < .25 || x > 4.75 ? [i] : []) },
        { kind: 'bars', label: 'Your last answers: percent off. More than 4 is wrong', v: w.off.map((x: number) => Math.min(x, 60)), max: 20, limit: 100 * OFF, bad: w.off.flatMap((x: number, i: number) => x > 100 * OFF ? [i] : []) },
      ];
    },
    hints: ['Two things go wrong, and the board shows both. Some readings lie very close to 0 or to 5 volts. And in some chains a part of the current takes another way.',
      'If the meter shows 4.96 volts, the truth is somewhere between 4.95 and 4.97. How many ohms is that, at the one end and at the other? Now do the same around 2.50. And then: put a meter in the middle with no sensor at all. If the meter were not there, what should it show? What does it show?',
      'Measure twice. The first reading gives a rough idea, the second uses a box of about the same size as what hangs below it, so that both get half. Then the meter: it is a resistor too, and it hangs beside the sensor. What you find is the two of them together. For two ways side by side, 1 / both = 1 / one + 1 / other. Measure each meter once, alone, and remember it.',
      `def below(meter, sensor=None):
    # the ohms of everything that hangs below the middle
    ohms = 10000
    for i in range(2):
        volts = max(probe(meter, ohms, sensor), 0.01)
        ohms = ...        # and use it for the next box
    return ohms

# inside = below(meter)          once for each meter name
# both = below(meter, sensor)
# answer: 1 / (1 / both - ...)`],
    card: { name: 'Voltage divider and loading', plain: 'Two resistors in a row share the volts in the ratio of their ohms. Whatever you connect to the middle becomes part of the circuit and moves the answer.', work: 'Most simple sensors are read like this: warmth, light, a knob, the charge of a battery. The reading is sharpest when both halves are about equal. Every meter has an input resistance: old needle meters have a few thousand to twenty thousand ohms for each volt of their range, modern ones about ten million in all. Engineers put a small amplifier in between, so that the sensor feels nothing. The same trap exists in software: a profiler or a log line that slows down what it measures. Left out tonight: the current also warms the sensor and changes it, and long wires pick up noise.', practise: 'On paper: two resistors of 100k share 9 volts. What does a meter with 1M show in the middle? And with 100k? Then build the formula in Python and draw the error for sensors from 1k to 1M.', say: 'You make 3.3 volts from 5 volts with two resistors. It measures 3.3. You connect the radio module and it does not start. What happened, and what do you use instead?', twist: 'The current through the sensor also warms it, and a warm sensor has fewer ohms. Now a small box is bad as well. How would you find out that this happens, using only the box?' },
    found: ['"They are all correct," says Hessa again, and lifts the oldest meter. "It told you the truth about a sensor with a meter on it. You wanted a sensor without one."', 'On the wall hangs a list of kiln temperatures. It ends in the middle of a line. The pencil still hangs beside it on its string, sharpened, ready for the next number.'],
  },
  {
    id: 'slow-to-fill', place: 'river', words: ['Seen', 'Not seen', 'Still out there'],
    title: 'Slow to fill', job: 'Charge the flash guns just far enough, and in time', need: [1, .9, .9], sizes: ['8 ships', '90 ships', '500 ships'], par: 61294,
    brief: ['On the pier stand flash guns that show ships the way in. A gun fills a capacitor with charge from a SUPPLY of 360 volts, through a resistor, and then lets it go in one flash. Every ship tells you how many volts it needs. Up to 6 percent more or less is fine. Weaker, and nobody sees it. Stronger, and the pilot sees nothing else for an hour.',
      'Ships call by pulling a bell cord. The salt eats the contacts, so a cord also touches by itself for a moment, up to cord.flutter ms. A real pull lasts at least cord.pull ms. At the end of each cord sits a small capacitor that fills while the contact is closed and empties while it is open. The bell rings when it is two thirds full. You choose the resistor in front of it, as often as you like. If more than 1 flash in 20 is for nobody, the harbour stops trusting you.',
      '"First they fill fast, then slowly," says Hessa. "Like me with soup." On the busiest night three more things matter. After a flash, a little charge stays in the gun. Old capacitors hold less than the label says, some only half. And the cords do not stay as they are.'],
    calls: [['CORDS', 'free', 'All bell cords. cord.id, cord.uf (microfarads), and cord.flutter and cord.pull (ms) as they are now'], ['tune(cord, ohms)', '10 ticks', 'Put this resistor in front of the capacitor of a cord. At dusk each cord has 10000 ohms'], ...W, ['call.gun, call.need', 'part of the call', 'Which gun can reach the ship (call.gun.id), and the volts it needs'], ['gun.ohms, gun.uf', 'part of the gun', 'Its resistor, and the microfarads on the label'], ['SUPPLY', 'free', 'The volts that fill the guns: 360'], ['volts(gun)', '5 ticks', 'The volts in a gun now'], ['charge(gun, ms)', 'the ms, and 40 ms for the switch', 'Fill a gun for this long. What is in it already stays in it'], ['fire(call)', '5 ticks', 'Flash for this ship']],
    start: `# ohms * microfarads / 1000 = ms
for cord in CORDS:
    tune(cord, 10000)

while is_open():
    wait()
    call = take()
    gun = call.gun
    slow = gun.ohms * gun.uf / 1000
    # After this many ms a gun has 228 volts. I looked.
    # Half the volts, half the time.
    charge(gun, slow * call.need / 228)
    fire(call)
`,
    setup(r, w) {
      const n = [8, 90, 500][w], guns = Array.from({ length: [1, 4, 8][w] }, (_, i) => ({ h: new Host('gun', { id: i + 1, ohms: pick(r, [1000, 1500, 2200]), uf: pick(r, [47, 68, 82, 100]) }), i, rc: 0, V: 0, rest: w === 2 ? between(r, 40, 60) : 0 }));
      for (const g of guns) g.rc = g.h.at.ohms * g.h.at.uf / 1000 * (w === 2 ? between(r, .5, .95) : 1);
      const cords = Array.from({ length: [1, 4, 8][w] }, (_, i) => { const flutter = w ? sig(between(r, 1, 9), 2) : 3, pull = w ? Math.round(flutter * (w === 2 ? between(r, 12, 14) : between(r, 6, 9))) : 60; return { turn: w === 2 ? between(r, .1, .4) : 9, worse: i % 2 ? 'pull' : 'flutter', h: new Host('cord', { id: i + 1, uf: new Flt(w ? pick(r, [.1, .22, .47, 1, 2.2, 4.7]) : 1), flutter: new Flt(flutter), pull }), flutter, pull, ohms: 10000 } });
      // In the last wave each cord changes once: the salt makes it touch by itself for longer, or its pilots get hasty. No single resistor fits both halves.
      const span = n * [500, 420, 420][w] * MS, change = (c: any) => { if (c.worse === 'flutter') c.flutter = sig(c.flutter * 4.4, 2); else c.pull = Math.round(c.pull / 4.2); c.h.at.flutter = new Flt(c.flutter); c.h.at.pull = c.pull; c.turn = 9 };
      const later = (c: any, t: number) => t >= c.turn * span, bad = (c: any, t: number) => c.flutter * (c.worse === 'flutter' && later(c, t) ? 4.4 : 1), held = (c: any, t: number) => c.pull / (c.worse === 'pull' && later(c, t) ? 4.2 : 1);
      const ev: any[] = [], order = () => ({ gun: pick(r, guns), need: Math.round(w ? between(r, w === 2 ? 125 : 90, 335) : between(r, 210, 245)) }), mean = [500, 420, 420][w] * MS; let t = 500;
      /** A contact that shakes for a while, then is still. */
      const shake = (len: number) => { const a: number[] = []; let left = len; while (left > len * .1) { const d = Math.min(left, len * between(r, .1, .35)); a.push(d); left -= d } return a };
      for (let i = 0; i < n; i++) {
        const c = pick(r, cords), shaky = bad(c, t) * .9, first = shake(shaky); if (first.length % 2) first.pop(); const last = shake(shaky); if (last.length % 2) last.pop();
        ev.push({ at: Math.round(t), c, segs: [...first, held(c, t) * between(r, 1.02, 1.8), ...last.map((x, j) => j % 2 ? x : x * .6), 1e4], ship: { ...order(), road: Math.floor(r.rnd() * 40) } });
        for (let j = 0; j < (w ? 3 : 1); j++) if (r.rnd() < .7) ev.push({ at: Math.round(t + r.rnd() * mean), c: pick(r, cords), segs: null }); t += 1 + between(r, .3, 1.7) * mean;
      }
      for (const e of ev) if (!e.segs) { e.segs = [bad(e.c, e.at) * between(r, .4, .98), 1e4]; e.ghost = order() } ev.sort((a, b) => a.at - b.at);
      r.total = n; r.dawn = Math.round(t + 60000); r.world = { change, later, guns, by: new Map(guns.map(g => [g.h, g])), cords, cby: new Map(cords.map(c => [c.h, c])), ev, next: 0, bells: [] as any[], calls: new Map(), id: 0, patience: [20000, 20000, 18000][w], ghosts: 0, missed: 0, shots: 0, curve: null, off: [] as number[] };
    },
    consts: r => ({ CORDS: new Tuple(r.world.cords.map((c: any) => c.h)), SUPPLY }),
    api: r => {
      const look = () => {
        const s = r.world, now = r.vm.now; for (const c of s.cords) if (s.later(c, now)) s.change(c);
        while (s.next < s.ev.length && s.ev[s.next].at <= now) {
          const e = s.ev[s.next++], at = rings(e.segs, Math.max(e.c.ohms * e.c.h.at.uf.f / 1000, 1e-6)); if (e.ship && !at.length) { r.lost++; s.missed++; r.blame(`a ship pulled cord ${e.c.h.at.id}, but its bell was too slow and did not ring`); r.emit('dark', { road: e.ship.road }) }
          at.forEach((x, i) => s.bells.push({ at: Math.ceil(e.at + x * MS), pulled: e.at, ship: i || !e.ship ? null : e.ship, o: e.ship ?? e.ghost, cord: e.c }));
        }
        s.bells.sort((a: any, b: any) => a.at - b.at); while (s.bells.length && s.bells[0].at <= now) { const b = s.bells.shift(), h = new Host('call', { id: ++s.id, gun: b.o.gun.h, need: b.o.need }), l: any = { h, at: b.at, due: b.pulled + s.patience, road: b.ship?.road ?? Math.floor(s.id * 7 % 40), state: 'tray' }; s.calls.set(l, b); r.byHost.set(h, l); r.tray.push(l); r.emit('arrive', { id: s.id, at: b.at }) }
      };
      const gun = (h: Val, f: string) => r.world.by.get(h) ?? raise('TypeError', `${f}() needs a gun, such as call.gun, not ${typeName(h ?? null)}`);
      return {
        tune: (_v, [h, x]) => { const c = r.world.cby.get(h) ?? raise('TypeError', `tune() needs a cord from CORDS, not ${typeName(h ?? null)}`); c.ohms = within(x, 'the resistor', 1, 1e8, 'ohms'); r.spend(10); look(); return null },
        waiting: () => { r.spend(1); look(); return r.tray.length },
        wait: () => { r.spend(1); look(); while (!r.tray.length) { const s = r.world, t = Math.min(s.ev[s.next]?.at ?? Infinity, s.bells[0]?.at ?? Infinity); if (t === Infinity) break; const d = Math.max(1, t - r.vm.now); r.waited += d; r.vm.sleep(d); look(); if (r.left <= 0) return null } return null },
        take: () => { r.spend(2); look(); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'no bell has rung. Call wait() first'); l.state = 'hand'; return l.h },
        volts: (_v, [h]) => { const g = gun(h, 'volts'); r.spend(5); look(); return new Flt(sig(g.V, 4)) },
        charge: (_v, [h, x]) => {
          const g = gun(h, 'charge'), ms = within(x, 'the time', 0, 1e5, 'ms'), from = g.V; r.spend(Math.round(ms * MS) + 400); look(); g.V = SUPPLY + (from - SUPPLY) * Math.exp(-ms / g.rc);
          const c = r.world.curve, more = c && c.g === g && !c.done ? c.parts : []; r.world.curve = { g, done: false, parts: [...more, [from, ms, g.rc]].slice(-60) }; return null;
        },
        fire: (_v, [h]) => {
          const l: any = r.byHost.get(h); if (!l) raise('TypeError', `fire() needs a call from take(), not ${typeName(h ?? null)}`); if (l.state !== 'hand') raise('ValueError', 'you already fired for that call');
          const s = r.world, b = s.calls.get(l), g = b.o.gun, V = g.V, need = b.o.need; r.spend(5); look(); l.state = 'gone'; s.shots++; g.V = Math.min(V, g.rest); if (s.curve?.g === g) { s.curve.done = true; s.curve.need = need } r.emit('strike');
          if (!b.ship) { s.ghosts++; r.blame(`cord ${b.cord.h.at.id} rang, but nobody pulled it. You flashed for nobody`); return null }
          keep(s.off, Math.round(100 * V / need), 40); const off = V / need - 1;
          if (Math.abs(off) > NEAR + 1e-9) { r.lost++; r.blame(`the flash had ${Math.round(V)} volts, and the ship needed ${need}: too ${off < 0 ? 'weak' : 'bright'}`); r.emit('lost', { road: l.road }) }
          else if (r.vm.now > l.due) { r.late++; r.blame(`the flash came ${Math.round((r.vm.now - l.due) / MS)} ms too late`); r.emit('send', { road: l.road, late: true }) } else { r.good++; r.emit('send', { road: l.road, late: false }) } return null;
        },
      };
    },
    judge: r => { const s = r.world; return s.ghosts > Math.max(2, s.shots / 20) ? `${s.ghosts} of ${s.shots} flashes were for nobody. A cord touched by itself, and its bell rang` : '' },
    score: r => Math.round((r.vm.now - r.waited) / MS), unit: 'ms of work',
    view: r => {
      const s = r.world, c = s.curve, pts: number[] = []; if (c) { const all = c.parts.reduce((a: number, p: number[]) => a + p[1], 0) || 1; for (const [from, ms, rc] of c.parts) { const k = Math.max(2, Math.round(44 * ms / all)); for (let i = 0; i < k && pts.length < 70; i++) pts.push(Math.round(SUPPLY + (from - SUPPLY) * Math.exp(-ms * i / (k - 1) / rc))) } }
      const bell = s.cords.map((q: any) => Math.round(clamp(spot(q.ohms * q.h.at.uf.f / 1000 * Math.log(3), q.flutter, q.pull), -60, 160)));
      return [
        { kind: 'line', label: c ? `Gun ${c.g.h.at.id} filling, in volts. ${c.done ? `The line is what the ship needs` : 'Fast at first, then slower'}` : 'No gun has been filled yet', v: pts, max: SUPPLY, ...(c?.need ? { limit: c.need } : {}) },
        { kind: 'bars', label: 'Your last flashes, in percent of what the ship needs. Red is more than 6 off', v: s.off.map((x: number) => Math.min(x, 200)), max: 130, limit: 100, bad: s.off.flatMap((x: number, i: number) => Math.abs(x - 100) > 6 ? [i] : []) },
        { kind: 'bars', label: `How slow each bell is. Under 0 it rings for nobody (${s.ghosts}), over 100 it misses ships (${s.missed})`, v: bell, names: s.cords.map((q: any) => String(q.h.at.id)), max: 120, limit: 100, bad: bell.flatMap((x: number, i: number) => x <= 0 || x >= 100 ? [i] : []) },
      ];
    },
    hints: ['Look at the curve of a gun: it is steep at first and flat at the end. And look at the last panel: some bells ring for nobody, others stay silent when a ship pulls. Does a bell that was good at dusk stay good?',
      'In each ms, a gun gains a share of what is still missing up to 360 volts. After one "slow" (ohms * microfarads / 1000), what is missing has shrunk to 0.37 of what it was. After two, to 0.37 * 0.37. So how long until only 40 volts are missing? And where does the count begin, if the gun was not empty?',
      'missing after = missing before * exp(-ms / slow). Turn it round: ms = slow * log(missing before / missing after). It also works backwards: charge for a short known time, read the volts before and after, and you can work out how slow the gun really is, whatever the label says. The bell is the same formula. Two thirds full means that the missing part went from 1 to a third.',
      `from math import log

# bell:  slow = cord.uf * ohms / 1000,  rings after slow * log(3)
#        that must be longer than a flutter and shorter than a pull,
#        all night, so look at the cords again and again

def fill(gun, want):
    now = volts(gun)
    if gun.id not in slow:
        test = ...              # a short, safe time
        charge(gun, test)
        after = volts(gun)
        slow[gun.id] = test / log(... / ...)
        now = after
    if now < want:
        charge(gun, slow[gun.id] * log(... / ...))`],
    card: { name: 'RC circuits and the time constant', plain: 'A capacitor fills through a resistor by a fixed share of what is missing. After one time constant (ohms times farads) it is 63% full, after three 95%, after five 99%.', work: 'Reset pins, camera flashes, switch filters, and the limit on how fast a wire on a chip can change: all of them are this one curve. The filter on the cord is a low-pass filter, and its price is delay: the bell always rings a little late. In code, the same filter is one line, x += (new - x) * share, known as a moving average with exponential weights. The same curve describes cooling tea and a cache that warms up. Simplified tonight: real capacitors also leak and dislike the cold, and the labels are often 20% off even when new. A real flash gun keeps hundreds of volts for minutes after you switch it off. That can kill. Never open one.', practise: 'In plain Python: fill a capacitor step by step, v += (5 - v) * dt / (R * C), and compare with the formula. Then make dt too large and watch it break.', say: 'A button is smoothed with 10k and 1 microfarad. How long until the input sees the press, and what goes wrong if you make it 100 times slower?', twist: 'The supply sags while a gun is filling, so you no longer know what "full" is. With how many readings can you find both the full value and the time constant?' },
    found: ['The last ship comes in without touching the wall. Her pilot has a paper bag for Hessa: plums, very ripe. "He was always generous," she says. "He pays by flash."', 'Under the pier hangs a cord that leads to no bell. Somebody tied it off with a very good knot and wrote on a label: "Finish this on Monday."'],
  },
  {
    id: 'small-hand', place: 'yard', storm: .3, words: ['Lifted and set down', 'Dropped or broken', 'Still to lift'],
    title: 'A small hand', job: 'Lift each load with a magnet, hold it, and let go cleanly', need: [1, .9, .9], sizes: ['6 bell coils', '40 loads', '150 loads'], par: 3705,
    brief: ['The yard is full of iron that nobody finished moving. Above it hangs a magnet: a coil of wire, fed with 24 volts. Your machine has one pin to control it. The pin gives 5 volts and at most 20 milliamps. The coil wants amps.',
      'So there is a transistor between them. The pin pushes a little current into it, through a resistor you choose. It then lets up to order.gain times as much through the coil, and no more. If it cannot open far enough, it stands half open and cooks. Over 150 degrees it is gone.',
      'For each order: bring the coil to at least order.low amps, stay between low and order.high for order.hold ms, then let go. The load falls off under a tenth of order.low, and that must take no more than order.quick ms. "One more thing," says Hessa, and holds up a finger. "A coil is stubborn. If current runs in it, it wants to go on running. If you leave it no way, it makes one." It goes through the transistor, and that stands 60 volts.'],
    calls: [...W, ['order.ohms, order.henry, order.gain', 'part of the order', 'The coil, and the transistor that comes with it'], ['order.low, order.high, order.hold, order.quick', 'part of the order', 'Amps, amps, ms, ms'], ['rig(order, base, home=None)', '5 ms', 'Connect this coil. base: ohms between pin and transistor (0.7 of the 5 volts stay there). home: ohms in a way back for the coil\'s current, which opens when you switch off. 0 is a plain wire, None is no way at all. While the current goes home, the transistor feels 24 volts + amps * home'], ['switch(on)', '0.01 ms', 'Set the pin: True or False. Each change warms the transistor a little'], ['pause(ms)', 'that many ms', 'Wait'], ['amps()', '0.02 ms', 'Amps in the coil now'], ['clock()', 'free', 'The time in ms'], ['let_go(order)', 'until the load falls', 'Switch off and wait until the load falls. Returns how many ms it took']],
    start: `# One pin, one transistor, one coil. On, hold, off.
while is_open():
    wait()
    order = take()
    rig(order, 1000)
    switch(True)
    pause(order.hold + 20)
    let_go(order)
`,
    setup(r, w) {
      const n = [6, 40, 150][w], g = [500, 700, 700][w] * TICK; let t = 0; r.world = { jobs: new Map(), on: null, hist: [], next: 0, res: [] as string[], bad: [] as boolean[], peak: { pin: 0, volts: 0, heat: 25 }, turns: 0 };
      for (let i = 0; i < n; i++) {
        const I = w ? between(r, 1.2, 3.6) : .3, high = sig(w ? I * 1.25 : .5), low = sig(w ? I * .8 : .25), calm = w === 1 && r.rnd() < .5, duty = w ? calm ? .81 : between(r, .35, .75) : 1, ohms = sig(w ? VOLTS * duty / I : 50), henry = sig(w ? between(r, .2, .4) * ohms / 6 : .7);
        const gain = Math.round(w ? high * between(r, 220, 420) : 200), wayTop = (STAND - VOLTS) / high, way = w === 2 ? wayTop * .65 : 0, quick = Math.round((henry / (ohms + way) * Math.log(high / (low / 10)) * 1000) * (w === 2 ? 1.04 : 1.3) + (w === 2 ? 1 : 2));
        const l = r.letter(t, t + [2e4, 5000, 5000][w] * TICK / 1, Math.floor(r.rnd() * 40), { ohms: new Flt(ohms), henry: new Flt(henry), gain, low: new Flt(low), high: new Flt(high), hold: Math.round(between(r, 120, 260)), quick }, 'order'); delete l.h.at.due;
        r.world.jobs.set(l, { l, ohms, henry, gain, low, high, hold: l.h.at.hold, quick, I: 0, pin: false, open: 0, home: null, heat: 25, from: -1, dead: '', kept: 0 }); t += 1 + between(r, .5, 1.5) * g;
      } r.dawn = Math.round(t + 6000 * TICK);
    },
    api: r => {
      const s = () => r.world;
      const fail = (j: any, short: string, why: string) => { if (j.dead) return; j.dead = short; j.l.state = 'gone'; r.lost++; keep(s().res, short, 8); keep(s().bad, true, 8); r.blame(`order ${j.l.h.at.id}: ${why}`); r.emit('crash'); r.emit('lost', { road: j.l.road }) };
      const mark = (j: any) => { if (r.vm.now >= s().next) { keep(s().hist, sig(j.I), 70); s().next = r.vm.now + 4 * TICK } };
      /** Moves the coil on by some ms. One straight formula for each state, so it is exact at any step. */
      const flow = (ms: number) => {
        const j = s().on; if (!j || ms <= 0) return; const dt = ms / 1000, top = j.dead ? Infinity : j.gain * j.open, was = j.I; let watts = 0;
        if (j.pin) { const full = VOLTS / j.ohms, I = full + (was - full) * Math.exp(-dt * j.ohms / j.henry); j.I = Math.min(I, Math.max(top, was > top ? top : 0)); watts = I > top ? (VOLTS - top * j.ohms) * top : .9 * j.I }
        else if (j.I) j.I *= Math.exp(-dt * (j.ohms + j.home) / j.henry);
        const goal = 25 + watts * 15, tau = .3; j.heat = goal + (j.heat - goal) * Math.exp(-dt / tau); if (!j.dead) s().peak.heat = Math.max(s().peak.heat, j.heat);
        if (j.heat > HOT) { fail(j, 'cooked', `the transistor could pass only ${sig(top)} amps, stood half open and cooked`); j.heat = 25 }
        if (j.from < 0 && j.I >= j.low) j.from = r.vm.now; if (j.I > j.high) fail(j, `${sig(j.I)} A`, `${sig(j.I)} amps in a coil that stands ${j.high}. It was on for too long`);
        if (j.from >= 0 && !j.kept && j.I < j.low) fail(j, 'dropped', `the amps fell to ${sig(j.I)} before the ${j.hold} ms were over, and the load dropped`); mark(j);
      };
      const flip = (j: any, on: boolean) => {
        if (j.pin === on) return; j.pin = on; s().turns++; j.heat += VOLTS * j.I * 4e-5 / 2 / .02; if (on || !j.I) return;
        if (j.home === null) { const bite = 500 * j.henry * j.I ** 2; s().peak.volts = 400; j.I = 0; if (bite > BITE) fail(j, `bite ${Math.round(bite)} mJ`, `you switched off, and the current had no way to go on. The coil pushed hundreds of volts into the transistor (${Math.round(bite)} millijoules, it stands ${BITE})`) ; j.home = 0 }
        else { const v = VOLTS + j.I * j.home; s().peak.volts = Math.max(s().peak.volts, v); if (v > STAND) fail(j, `${Math.round(v)} V`, `the way home was so narrow that the coil pushed ${Math.round(v)} volts into the transistor. It stands ${STAND}`) }
      };
      const go = (ms: number) => { let left = Math.round(ms * TICK); while (left > 0 && r.left > 0) { const d = Math.min(left, 4 * TICK); r.spend(d); flow(d / TICK); left -= d } };
      /** The coil on the magnet. A loop that waits for amps that never come ends here, with a reason, and not silently at dawn. */
      const rigged = (f: string) => { const j = s().on ?? raise('RuntimeError', `no coil is connected. Call rig(order, base) before ${f}()`); if (!j.done && r.vm.now - j.since > 2000 * TICK) raise('RuntimeError', `order ${j.l.h.at.id} has been on the magnet for 2 seconds, with ${sig(j.I)} amps in the coil. Your code waits for something that never comes`); return j };
      return {
        rig: (_v, [h, b, x]) => {
          const l = r.held(h, 'rig'), base = within(b, 'the base resistor', 1, 1e7, 'ohms'), home = x == null ? null : within(x, 'the way home', 0, 1e6, 'ohms'), old = s().on; if (old && !old.done && old.l !== l) raise('RuntimeError', `order ${old.l.h.at.id} still hangs on the magnet. Call let_go(order) first`);
          const j = s().jobs.get(l); if (j.pin) raise('RuntimeError', 'the coil is on. Do not touch its wires now'); r.spend(5 * TICK); Object.assign(j, { open: (PIN - BASE) / base, home }); j.since ??= r.vm.now; const mA = 1000 * j.open; s().on = j; s().hist = []; s().peak = { pin: mA, volts: 0, heat: 25 };
          if (mA > HAND) { fail(j, `pin ${Math.round(mA)} mA`, `the pin had to give ${Math.round(mA)} milliamps, and it can give ${HAND}. It is burnt`) } return null;
        },
        switch: (_v, [on]) => { const j = rigged('switch'); if (typeof on !== 'boolean' && on !== 0 && on !== 1) raise('TypeError', `switch() needs True or False, not ${typeName(on ?? null)}`); r.spend(1); flow(.01); flip(j, !!on); return null },
        pause: (_v, [x]) => { go(within(x, 'the pause', 0, 1e5, 'ms')); return null },
        amps: () => { const j = rigged('amps'); r.spend(2); flow(.02); return new Flt(sig(j.I, 4)) },
        clock: () => new Flt(r.vm.now / TICK),
        let_go: (_v, [h]) => {
          const j = s().jobs.get(r.byHost.get(h)); if (!j) raise('TypeError', `let_go() needs an order, not ${typeName(h ?? null)}`); if (s().on !== j) raise('RuntimeError', 'that order does not hang on the magnet. Call rig() first'); if (j.done) raise('ValueError', 'you already let go of that order');
          const held = j.from < 0 ? 0 : (r.vm.now - j.from) / TICK; if (j.from < 0) fail(j, 'no lift', `the coil never reached ${j.low} amps, so nothing was lifted`); else if (held < j.hold - .05) fail(j, 'too short', `it was held for ${Math.round(held)} ms, not ${j.hold}`);
          j.kept = 1; const t = r.vm.now; flip(j, false); while (j.I > j.low / 10 && r.left > 0) go(1); j.I = 0; j.done = true; const ms = (r.vm.now - t) / TICK;
          if (!j.dead) { if (ms > j.quick + 1) fail(j, `slow ${Math.round(ms)} ms`, `the load hung on for ${Math.round(ms)} ms after you switched off, and ${j.quick} were allowed`); else { r.deliver(j.l, j.l.road); keep(s().res, 'good', 8); keep(s().bad, false, 8) } } return new Flt(sig(ms, 4));
        },
      };
    },
    score: r => r.world.turns, unit: 'switchings',
    view: r => {
      const s = r.world, j = s.on, p = s.peak; if (!j) return [{ kind: 'cells', label: 'No coil is connected yet', v: [null] }];
      return [
        { kind: 'line', label: `Amps in the coil. It must stay between the lower line (${j.low}) and the limit (${j.high}) for ${j.hold} ms`, v: s.hist.slice(), v2: s.hist.map(() => j.low), limit: j.high, max: j.high },
        { kind: 'bars', label: `Strain in percent: the pin (${HAND} mA), the transistor's volts (${STAND}) and its heat (${HOT} degrees)`, names: ['pin', 'volts', 'heat'], v: [100 * p.pin / HAND, 100 * p.volts / STAND, 100 * p.heat / HOT].map(x => Math.round(Math.min(x, 300))), max: 120, limit: 100, bad: [p.pin > HAND, p.volts > STAND, p.heat > HOT].flatMap((x, i) => x ? [i] : []) },
        { kind: 'cells', label: 'The last orders, newest on the right, and what broke', v: s.res.length ? s.res.slice() : ['none yet'], bad: s.bad.flatMap((x: boolean, i: number) => x ? [i] : []) },
      ];
    },
    hints: ['Read the last panel. There are four ways to fail here: the coil bites, it gets too many amps, it lets go too slowly, or the transistor cooks. Which one comes first?',
      'Where can the current in the coil go when the transistor closes? Give it a way home. And if the coil may have 2 amps, but 24 volts push 5 amps through it, what can one pin that knows only on and off do about that?',
      'Switch off a little before the top and on again a little above the bottom, as often as you need. The coil is slow, so the amps move gently between the two. Then the way home. A plain wire is safe, but the current runs round and round in it, and the load hangs on. More ohms stop it faster, but push up the volts in the transistor: 24 + amps * home. How many ohms can you afford? On the last night the loads are in a hurry, and half of that is not enough.',
      `rig(order, base, home)
# base: the pin must push at least order.high / order.gain amps
#       (better twice that), and at most 0.020
# home: 24 + order.high * home must stay under 60

switch(True)
while amps() < ...: pause(1)
end = clock() + order.hold
while clock() < end:
    now = amps()
    if now > ...: switch(False)
    elif now < ...: switch(True)
    pause(1)
let_go(order)`],
    card: { name: 'Transistor switch, flyback path and switching a coil for less power', plain: 'A small current opens a big one. A coil keeps its current going, so give it a safe way when you switch off. Switch fast enough, and the share of time that you are on decides the average.', work: 'Relays, motors, valves and power supplies are all driven like this. A diode beside the coil is the usual way home, called a flyback or freewheel diode. It only lets current through when the switch is off. More resistance (or a Zener diode) in that way makes a relay open faster. With a fixed rhythm, the switching is called PWM, and the average is roughly the share of on-time. What you did, switching at two limits, is called hysteresis or bang-bang current control. On a microcontroller you would write digitalWrite or set a timer for PWM. Left out tonight: the diode keeps about 0.7 volts, and iron changes how the coil behaves. Today many people take a MOSFET, which needs almost no current at its gate.', practise: 'On paper: a relay coil of 12 volts and 100 mA, a pin of 3.3 volts, a transistor with a gain of 100. Choose the base resistor so that the transistor is open for sure. Then draw where the diode goes, and which way it points.', say: 'Your board resets each time a relay switches off. What do you suspect, and what do you add?', twist: 'Two magnets lift one long beam, and they must let go together. Their coils are different. What do you change?' },
    found: ['The yard is empty for the first time in years. Hessa walks across it slowly, as if somebody might want the iron back.', '"A small hand on a big switch," she says. She looks at the harbour. "That is how all of this ran, you know. A few people, and good switches." Above the works a single lamp is on. You did not hang that one.'],
  },
];
