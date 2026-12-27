import { List, PSet, raise, Tuple, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { int, num, py, shuffle, Flt, Host } from '../kit.ts';

const within = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
/** Noise with a bell shape and the given spread. */
const bell = (r: Run, sd: number) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd()) * sd;
const mod = (x: number, m: number) => ((x % m) + m) % m;
/** The shorter way round, from -180 to 180 degrees. */
const shorter = (d: number) => mod(d + 180, 360) - 180;
const red = (n: number, f: (i: number) => boolean) => Array.from({ length: n }, (_, i) => i).filter(f);
const finite = (x: number, what: string) => Number.isFinite(x) ? x : raise('ValueError', `${what} is endless. Something was divided or multiplied too often`);

// ---- too few looks ----
/** pos: where the light really points at each frame, without cutting at 360. raw: the same with the twist of the chain. pts: what the town has, [frame, degrees it drew, degrees you sent]. */
type Reel = { h: Host; id: number; pos: number[]; raw: number[]; rough: boolean; pts: number[][]; full: number; tag: string; bad: number };
const NEAR = 30;
/** Where the town's pen is at each of these frames (rising). It joins two numbers with a straight line. */
const pen = (x: Reel, frames: number[]) => { let i = 0; const p = x.pts; return frames.map(f => { if (!p.length) return 0; while (i < p.length - 1 && p[i + 1][0] <= f) i++; const a = p[i], b = p[i + 1]; return !b || f <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]) }) };
/** Says in words what spoiled a drawing. */
const spoiled = (x: Reel): [string, string] => {
  const p = x.pts, at = (f: number) => x.pos[Math.min(x.pos.length - 1, Math.max(0, Math.round(f)))]; if (!p.length) return ['no numbers', 'the town got no numbers at all'];
  for (let i = 0; i < p.length; i++) {
    const f = p[i][0], off = Math.abs(shorter(p[i][2] - at(f)));
    if (i) { const real = at(f) - at(p[i - 1][0]), drew = p[i][1] - p[i - 1][1]; if (Math.abs(real) >= 180 && Math.abs(real - drew) > 180) return [real * drew < 0 ? 'backwards' : 'lost a turn', `between frames ${Math.round(p[i - 1][0])} and ${Math.round(f)} the light turned ${Math.abs(Math.round(real))} degrees, and the town drew ${Math.abs(Math.round(drew))}${real * drew < 0 ? ' the other way' : ''}`] }
    if (off > NEAR) { const k = Math.min(x.raw.length - 1, Math.round(f)), same = [k - 1, k, k + 1].some(j => Math.abs(shorter(p[i][2] - (x.raw[j] ?? 1e3))) < 3); return x.rough && same ? ['twist', `your number for frame ${Math.round(f)} caught the twist of the chain, ${Math.round(off)} degrees off`] : ['wrong number', `your number for frame ${Math.round(f)} was ${Math.round(off)} degrees away from the light`] }
  }
  if (x.full) return ['ran out', `all its numbers were used up by frame ${x.full}`];
  // Every number was good, so the fault lies between two of them: find the worst place.
  const all = pen(x, x.pos.map((_, f) => f)), miss = all.map((d, f) => Math.abs(d - x.pos[f])), w = miss.indexOf(Math.max(...miss)), k = p.findIndex(q => q[0] > w);
  return ['too few', `at frame ${w} the pen was ${Math.round(miss[w])} degrees off, ${k > 0 ? `between your numbers for frames ${Math.round(p[k - 1][0])} and ${Math.round(p[k][0])}. The light did not turn evenly there` : k ? `after your last number, for frame ${Math.round(p[p.length - 1][0])}` : `before your first number, for frame ${Math.round(p[0][0])}`}`];
};

const looks: Night = {
  id: 'too-few-looks', place: 'network', words: ['Drawn right', 'Drawn wrong', 'Reels to go'],
  title: 'Too few looks', job: 'Send the town a true drawing of each turning light', need: [1, .93, .93], sizes: ['6 lights, slow, calm sea', '16 lights, some quick, calm sea', '40 lights, rough sea'], par: 4045, unit: 'numbers on the wire', score: r => r.world.sent,
  brief: [
    'The listening post stands on the last rock before open water. Mirela Voss keeps it. She hears what others call noise, and she has seen you stop to listen. "Good," she says. "Most people talk." On the buoys below, lights turn round and round. She has filmed each of them, one reel for each light.',
    'The wire to Lowmere is thin, so you cannot send every frame. For each reel, send at most reel.numbers pairs of a frame and a direction, in degrees. A pen in the town joins your numbers with straight lines, and between two numbers it always goes the shorter way round. In at least 95 of 100 frames the pen must be within 30 degrees of the light, with every full turn counted. The lights speed up, slow down and turn back.',
    'In a rough sea each buoy also twists on its chain, to and fro, once every 5 to 8 frames, far enough to spoil a drawing. The town wants the turning of the light without the twist.',
  ],
  calls: [
    ['is_open()', 'free', 'True while there are reels to send'],
    ['next_reel()', '10 ticks', 'Put on the next reel. It has .id, .frame (the next frame to see), .left (frames to go), .numbers (how many you may still send) and .quickest (the frames of one whole turn when this light is at its fastest)'],
    ['look(reel)', '1 tick', 'See the next frame: the direction of the light, 0 to 359. Moves the reel on by one. After the end it gives the last frame again'],
    ['skip(reel, frames)', '1 tick', 'Move the reel on without looking'],
    ['send(reel, frame, degrees)', '5 ticks', 'One number on the wire: at this frame the light points there. False if you have none left. Send the frames in order. Before the first number and after the last one the pen stands still, and so does the light'],
  ],
  start: `# One look in every hundred frames, straight onto the wire.
while is_open():
    reel = next_reel()
    while reel.left > 0:
        send(reel, reel.frame, look(reel))
        skip(reel, 99)
`,
  setup(r, w) {
    const n = [6, 16, 40][w], len = [900, 1200, 1500][w], reels: Reel[] = [], quick = shuffle(Array.from({ length: n }, (_, i) => w === 2 || (w === 1 && i % 4) ? within(r, 36, 110) : within(r, 320, 480)), r.rnd);
    for (let id = 1; id <= n; id++) {
      const q = Math.round(quick[id - 1]), top = 360 / q, frames = len + Math.floor(r.rnd() * 200), pos: number[] = []; let x = Math.floor(r.rnd() * 360), v = 0, want = 0, turn = 0, till = 8, way = r.rnd() < .5 ? 1 : -1;
      // It starts and ends at rest. In between, fast and slow stretches take turns, and the way round changes now and then.
      for (let f = 0; f < frames; f++) { if (f >= till) { want = frames - f < q * 2 + 60 ? 0 : way * top * (turn++ % 2 ? within(r, .15, .5) : within(r, .85, 1)); if (r.rnd() < .4) way = -way; till = f + Math.round(within(r, 90, 220)); if (want && till > frames - q * 2 - 60) till = frames - q * 2 - 59 } v += (want - v) * Math.min(.2, 4 / q); x += v; pos.push(x) }
      const rough = w === 2, A = rough ? within(r, 55, 75) : 0, P = within(r, 5, 8), ph = r.rnd() * 6.283, raw = pos.map((p, f) => Math.round(mod(p + A * Math.sin(2 * Math.PI * f / P + ph), 360)) % 360);
      reels.push({ h: new Host('reel', { id, frame: 0, left: frames, numbers: Math.ceil(frames / q * 8) + 4, quickest: q }), id, pos, raw, rough, pts: [], full: 0, tag: '', bad: 0 });
    }
    r.world = { reels, i: -1, on: null as Reel | null, sent: 0, done: [] as Reel[] }; r.total = n; r.dawn = reels.reduce((a, x) => a + x.pos.length, 0) * 600 + 20000; // the brief names no time limit, so a slow way to smooth must not lose
  },
  api: r => {
    const w = r.world, reel = (h: Val, f: string): Reel => { const x = w.reels.find((x: Reel) => x.h === h); if (!x) raise('TypeError', `${f}() needs a reel, not ${typeName(h ?? null)}`); if (x !== w.on) raise('ValueError', 'that reel is already back in its box. Use the one from the last next_reel()'); return x };
    const move = (x: Reel, k: number) => { const n = x.pos.length; x.h.at.frame = Math.min(n, x.h.at.frame + k); x.h.at.left = n - x.h.at.frame };
    const close = () => {
      const x: Reel = w.on; if (!x) return; w.on = null; const f = red(x.pos.length, () => true), p = pen(x, f), bad = x.pts.length ? f.filter(i => Math.abs(p[i] - x.pos[i]) > NEAR).length : x.pos.length; x.bad = Math.max(1, Math.round(100 * bad / x.pos.length)) * +(bad > 0); w.done.push(x);
      if (bad <= x.pos.length * .05) { r.good++; r.emit('send', { road: x.id % 40 }) } else { const [tag, why] = spoiled(x); x.tag = tag; r.lost++; r.blame(`light ${x.id}: ${why}`); r.emit('lost', { road: x.id % 40 }) }
    };
    return {
      is_open: () => { if (w.on && !w.on.h.at.left) close(); return r.left > 0 },
      next_reel: () => { r.spend(10); close(); const x = w.reels[++w.i]; if (!x) return null; w.on = x; return x.h },
      look: (_v, [h]) => { const x = reel(h, 'look'); r.spend(1); const d = x.raw[Math.min(x.raw.length - 1, x.h.at.frame)]; move(x, 1); return d },
      skip: (_v, [h, k]) => { const x = reel(h, 'skip'), n = int(k, 'the number of frames to skip', 0); r.spend(1); move(x, n); return null },
      send: (_v, [h, f, d]) => {
        const x = reel(h, 'send'), at = finite(num(f, 'the frame'), 'the frame'), deg = finite(num(d, 'the direction'), 'the direction'), p = x.pts, last = p[p.length - 1]; if (at < 0) raise('ValueError', 'there is no frame before 0'); if (at > x.h.at.frame && x.h.at.left > 0) raise('ValueError', `you have not seen frame ${Math.round(at * 10) / 10} yet. The reel stands at frame ${x.h.at.frame}`); if (last && at <= last[0]) raise('ValueError', `send the frames in order: ${Math.round(at * 10) / 10} does not come after ${Math.round(last[0] * 10) / 10}`);
        r.spend(5); if (x.h.at.numbers < 1) { x.full ||= x.h.at.frame; return false } x.h.at.numbers--; w.sent++; const here = x.pos[Math.min(x.pos.length - 1, Math.round(at))]; p.push([at, last ? last[1] + shorter(deg - last[1]) : here + shorter(deg - here), deg]); return true;
      },
    };
  },
  view: r => {
    const w = r.world, x: Reel | null = w.on?.pts.length > 1 ? w.on : w.done[w.done.length - 1] ?? w.on, d: Reel[] = w.done.slice(-20), miss = w.done.filter((x: Reel) => x.tag).slice(-6); if (!x) return [{ kind: 'line', label: 'No reel yet', v: [] }];
    const end = x.pts.length ? x.pts[x.pts.length - 1][0] : 0, f = Array.from({ length: 76 }, (_, i) => Math.min(x.pos.length - 1, Math.round(end * i / 75))), p = pen(x, f), a = x.pos[0], turns = (v: number) => Math.round((v - a) / 3.6) / 100;
    const out: Panel[] = [{ kind: 'line', label: `Light ${x.id}, in turns. Solid: the town's pen. Dashed: the light`, v: p.map(turns), v2: f.map(i => turns(x.pos[i])) }, { kind: 'line', label: 'How far the pen is from the light, in degrees. Allowed: 30 each way', v: f.map((i, k) => Math.round(Math.max(-180, Math.min(180, p[k] - x.pos[i])))), limit: NEAR }];
    out.push(miss.length ? { kind: 'cells', label: 'Bad drawings: the light, and what spoiled it', v: miss.map((x: Reel) => `${x.id} ${x.tag}`), bad: red(miss.length, () => true) } : { kind: 'bars', label: 'Last drawings: percent of frames drawn wrong', v: d.map(x => x.bad), limit: 5, max: 20 }); return out;
  },
  hints: [
    'Look at the two lines on the board. Some quick lights go round and round, and the pen in the town turns slowly the other way. Print the numbers you send for one of them. Could a person who sees only these numbers know better?',
    'The pen goes the shorter way round. So how far may a light turn between two numbers before the pen is fooled? reel.quickest tells you how many frames one whole turn can take. Then look at the third wave: the light is turning evenly, but the pen sways. Where does a sway come from that nobody sees in the frames?',
    'Two rules. Send more than two numbers for each of the quickest turns. And a twist that is quicker than your numbers cannot be left in: one single frame catches it at a random moment. Look at every frame between two numbers and send the average. But the average of 359 and 1 is not 180, so add up the small steps from frame to frame first.',
    'def step(a, b):    # from a to b, the shorter way\n    return (b - a + 180) % 360 - 180\n\ngap = ...          # from reel.quickest\nwhere = last = 0\nwhile reel.left > 0:\n    first = reel.frame\n    total = 0\n    for _ in range(gap):\n        now = look(reel)\n        where += step(last, now)\n        last = now\n        total += ...\n    send(reel, first + gap / 2, ...)',
  ],
  card: {
    name: 'Sampling, aliasing and the Nyquist limit',
    plain: 'Looks that come too seldom do not only miss things, they invent things: a fast turn becomes a slow one, often backwards. You need more than two looks for each swing of the fastest part. Anything faster must be removed before you thin the looks out, because afterwards nobody can tell it from the truth.',
    work: 'Sound at 44,100 samples a second can hold swings up to 22,050 a second, and a filter takes away the rest before the converter. It is why wheels turn backwards in films and why fine cloth shimmers in small pictures. It also bites in dashboards: a value read once a minute can show a slow wave that is really a job running every 61 seconds. Your average over the gap is a simple low-pass filter. It weakens the fast twist, it does not remove it completely.',
    practise: 'In Python, take sin(2 * pi * 0.99 * t) for t = 0, 1, 2 up to 200 and plot the points. You will see a slow wave that turns the other way. Then take 100 points for each t, average each hundred, and plot again.',
    say: 'A sensor is read 100 times a second, and the plot shows a slow wave of 2 swings a second. Name three real speeds that could have made it.',
    twist: 'You sent as many numbers for a slow stretch as for a fast one. How few could you send if you only sent a number when the light had really moved? What would you have to know to be sure that you missed nothing?',
  },
  found: [
    'In Lowmere a pen has drawn forty lights, and every turn is in it. Somebody sent one word back over the wire: "Backwards?" Mirela wrote: "Not any more."',
    'She points out over the water, past the last buoy. There is one light that she cannot film. It does not turn. It blinks, only on clear nights, and people call it the Far Light. "Everyone says it is broken," says Mirela. "Broken things do not repeat themselves."',
  ],
};

// ---- which notes ----
type Strip = { bells: { note: number; loud: number; ph: number }[]; n: number };
const SOFT = .4;

const notes: Night = {
  id: 'which-notes', place: 'office', storm: .3, words: ['Heard right', 'Wrong or late', 'Not answered yet'],
  title: 'Which notes', job: 'Name every bell that rings in the noise', need: [1, .9, .9], sizes: ['10 strips of 64, bells struck on time', '8 strips of 256, struck at any moment', '10 strips of 1,024, struck at any moment'], par: 339372,
  brief: [
    'Fog, and nothing to see. But the harbour is full of bells, on buoys and boats and doors, and they all ring at once. Mirela hangs a microphone out of the window. It writes what it hears on strips of paper, one number for each moment: how far the air was pushed.',
    'Each bell has its own note. Note 5 swings exactly 5 times to and fro from one end of the strip to the other, note 6 swings 6 times. A strip with n numbers can hold the notes from 1 up to n // 2 - 1. Every bell swings at least SOFT to each side. The wind is in there as well.',
    'For each strip, answer with a list of the notes that ring in it, all of them and no others. In the early evening every bell is struck at the moment when the strip begins. Later nobody waits for you.',
  ],
  calls: [
    ['is_open()', 'free', 'True while strips are still coming or waiting'], ['wait()', '1 tick', 'Sleep until a strip is ready'],
    ['take()', '2 ticks', 'The oldest strip. It has .id, .due (ticks) and .sound, a list of numbers. The length is 64, 256 or 1,024'],
    ['answer(strip, notes)', '10 ticks', 'Say which notes ring in it, as a list of whole numbers in any order'],
    ['clock()', 'free', 'Ticks since the night began'], ['sin, cos, pi, sqrt', 'part of Python', 'Import them from math. Complex numbers such as 2j do not work here'], ['SOFT', 'free', 'The softest bell swings this far to each side'],
  ],
  start: `from math import sin, pi

# Lay one pure note over the strip, multiply, and add it all up.
# If that bell is in there, the sum grows. If not, it stays small.
while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    heard = []
    for note in range(1, n // 2):
        total = 0
        for i, x in enumerate(strip.sound):
            total += x * sin(2 * pi * note * i / n)
        if total * 2 / n > SOFT * 0.6:
            heard.append(note)
    answer(strip, heard)
`,
  setup(r, w) {
    const count = [10, 8, 10][w], n = [64, 256, 1024][w], every = [4000, 60000, 100000][w], allow = [9000, 120000, 200000][w], noise = [.15, .4, .7][w]; let t = 40; r.world = { of: new Map<Letter, Strip>(), log: [] as any[], allow };
    for (let c = 0; c < count; c++) {
      const top = n / 2 - 1, k = 2 + Math.floor(r.rnd() * [2, 4, 5][w]), have = new Set<number>(); while (have.size < k) { const a = 1 + Math.floor(r.rnd() * top); have.add(a); if (w && have.size < k && r.rnd() < .5 && a + 2 <= top) have.add(a + 1 + Math.floor(r.rnd() * 2)) }
      const bells = [...have].sort((a, b) => a - b).map(note => ({ note, loud: SOFT * within(r, 1, w ? 3 : 2), ph: w ? r.rnd() * 6.283 : 0 }));
      const sound = Array.from({ length: n }, (_, i) => { let x = bell(r, noise); for (const b of bells) x += b.loud * Math.sin(2 * Math.PI * b.note * i / n + b.ph); return new Flt(Math.round(x * 1000) / 1000) });
      const l = r.letter(t, t + allow, Math.floor(r.rnd() * 40), { sound: new List(sound) }, 'strip'); r.world.of.set(l, { bells, n }); t += Math.round(every * within(r, .9, 1.1));
    }
    r.dawn = t + allow;
  },
  consts: () => ({ SOFT: new Flt(SOFT) }),
  api: r => ({
    clock: () => r.vm.now,
    answer: (_v, [h, x]) => {
      const l = r.held(h, 'answer'), s: Strip = r.world.of.get(l), a = x instanceof List || x instanceof Tuple ? x.a : x instanceof PSet ? [...x.m.values()] : raise('TypeError', `answer() needs a list of notes, such as [5, 12], not ${typeName(x ?? null)}`), said = new Set<number>(); for (const v of a.slice(0, 2000)) said.add(int(v, 'a note', 0, s.n)); r.spend(10);
      const missed = s.bells.filter(b => !said.has(b.note)), extra = [...said].filter(v => !s.bells.some(b => b.note === v)), id = l.h.at.id, late = r.vm.now > l.due, log = { id, bells: s.bells, said, extra, took: r.vm.now - l.at, late }; r.world.log.push(log); if (r.world.log.length > 20) r.world.log.shift();
      if (!missed.length && !extra.length) { r.deliver(l, l.road); return null }
      const b = missed[0], hid = b && Math.cos(b.ph) < .62; l.state = 'gone'; r.lost++; r.blame(b ? `strip ${id}: you missed note ${b.note}, as loud as ${b.loud.toFixed(1)}${hid ? `. It was struck ${Math.round(100 * b.ph / 6.283)} percent of a swing away from the start of the strip` : ''}` : `strip ${id}: note ${extra[0]} does not ring in it`); r.emit('lost', { road: l.road }); return null;
    },
  }),
  view: r => {
    const w = r.world, hand = r.L.slice(0, r.nextL).filter(l => l.state === 'hand'), l = hand[0] ?? r.tray[0], log = w.log[w.log.length - 1], n = l ? w.of.get(l).n : 0, all = log ? [...log.bells.map((b: any) => [b.note, b.loud, log.said.has(b.note)]), ...log.extra.slice(0, 8).map((v: number) => [v, .1, false])] as [number, number, boolean][] : [], open = [...hand, ...r.tray].slice(0, 20), gone = w.log.filter((x: any) => x.late).length;
    return [
      { kind: 'line', label: l ? `Strip ${l.h.at.id}: ${n > 80 ? `the first 80 of ${n}` : `all ${n}`} numbers` : 'No strip on the table', v: l ? l.h.at.sound.a.slice(0, 80).map((x: Val) => x instanceof Flt ? x.f : typeof x === 'number' ? x : 0) : [] },
      { kind: 'bars', label: log ? `Bells in strip ${log.id}, by note. Red: ${log.bells.length - all.filter(x => x[2]).length} missed, ${log.extra.length} not there` : 'Nothing answered yet', v: all.map(x => Math.round(x[1] * 100) / 100), names: all.map(x => String(x[0])), max: 1.3, bad: red(all.length, i => !all[i][2]), mark: red(all.length, i => all[i][2]) },
      { kind: 'bars', label: `Wait of each open strip, in thousand ticks. ${gone} of the last ${w.log.length} came too late`, v: open.map(l => Math.round((r.vm.now - l.at) / 100) / 10), limit: w.allow / 1000, bad: red(open.length, i => r.vm.now > open[i].due) },
    ];
  },
  hints: [
    'At Midnight, look at the red bars: loud bells that you did not hear. A pure note that swings up while the bell swings down gives a sum below zero. What does the sum give when the bell runs exactly a quarter of a swing behind?',
    'Compare each note twice, once with sin and once with cos. A bell that hides from one of them is loud in the other, and sqrt(a * a + b * b) is its size, whenever it was struck. That wins Midnight. For The rush, count: how many ticks does a strip of 1,024 cost you? How much of that work is done again and again?',
    'Put the numbers from the even places in one strip and those from the odd places in another. Each half is a strip like the first, only shorter, and it holds the sums for half as many notes. The whole sum for note k is the even sum plus the odd sum, turned a little. The sum for note k + n/2 uses the same two halves, with a minus. Halve again, until a strip has one number.',
    'def sums(x):          # a pair (cos sum, sin sum) for every note\n    n = len(x)\n    if n == 1:\n        return [(x[0], 0)]\n    even = sums(x[0::2])\n    odd = sums(x[1::2])\n    out = [None] * n\n    for k in range(n // 2):\n        a, b = even[k]\n        c, d = odd[k]\n        angle = 2 * pi * k / n\n        # turn the odd pair by this angle\n        p = c * cos(angle) - d * sin(angle)\n        q = ...\n        out[k] = (a + p, b + q)\n        out[k + n // 2] = ...\n    return out',
  ],
  card: {
    name: 'Fourier transform, and the fast Fourier transform (FFT)',
    plain: 'Any strip can be written as a sum of pure waves. To see how much of one wave is in it, multiply by that wave and add up, once with cos and once with sin. The fast way halves the strip again and again and uses each half sum twice: n times log n steps instead of n times n.',
    work: 'Radio, Wi-Fi, MP3 and JPEG (with a close relative), medical scans, the search for a worn bearing in a motor, and the multiplication of very long numbers. At work you call numpy.fft.rfft and never write it. Tonight each bell swings a whole number of times in the strip. Real ones do not, and then a bell leaks into the notes beside it. That is why people first fade the strip in and out at its ends, with a window.',
    practise: 'With numpy: make 1,024 samples of two sines plus noise, call numpy.fft.rfft, and plot the absolute values. Then change one sine from 50 to 50.5 swings and look again. LeetCode 43 Multiply Strings can also be solved with an FFT.',
    say: 'Why is one sum with sin not enough to find a bell? And where exactly do the saved steps of the fast version come from?',
    twist: 'If you only want three known notes, the slow way with three notes is cheaper than the fast way with all of them. Telephones find the pressed key like that (Goertzel). Where is the point at which the fast way wins? And a third way: in every fourth number, high notes fold down onto low ones, as in the films. How would you find out which of the folded notes really rings?',
  },
  found: [
    'Mirela puts your list beside her own. She made hers by ear, before you had the strip in your hands. Yours has one bell more. She goes to the window and listens for a long time. "The door of the chandler," she says at last. "I thought that was me."',
    'Between the strips lies an old one that nobody asked about. Mirela wrote on the back: "Taken on a clear night, no wind, nothing ringing. So why is there a rhythm in it?"',
  ],
};

// ---- clean it ----
const HUM = 8, WITHIN = 2, GRACE = 12, PACE = 400, SLOW = 2000;

const clean: Night = {
  id: 'clean-it', place: 'ridge', storm: .5, words: ['Close enough', 'Shaky, slow or late', 'Still to come'],
  title: 'Clean it', job: 'Say how bright the light really is, now', need: [.93, .93, .91], sizes: ['300 readings, almost clean', '1,200 readings, with a hum', '4,000 readings, hum and heavy noise'], par: 64, unit: 'hundredths of a step off, on average', score: r => 100 * r.world.off / Math.max(1, r.world.offN),
  brief: [
    'Mirela has pointed a light cell at one lamp across the bay. A new reading comes every 400 ticks, whether you are ready or not. The lamp holds one brightness for a while, at least 60 readings, and then jumps to another one, at least JUMP steps higher or lower. The boats in the bay steer by it, so they need to know its brightness now, not a minute ago.',
    'After each reading, say how bright the lamp is. You must be within 2 steps of the truth, and you must say it within 2,000 ticks after the reading. The boats forgive you the first 12 readings of the night, and the first 12 after each jump.',
    'The reading is not the truth. The generator below hums: it pushes the readings up and down in an even wave, one whole wave every HUM readings. And the later the night, the more the cell crackles.',
  ],
  calls: [
    ['is_open()', 'free', 'True while readings are still coming'],
    ['next_reading()', '1 tick', 'The oldest reading you have not seen, a number. Sleeps until there is one'],
    ['say(brightness)', '2 ticks', 'How bright the lamp is at the last reading you took. Once for each reading'],
    ['clock()', 'free', 'Ticks since the night began'], ['HUM', 'free', 'Readings in one whole wave of the hum'], ['JUMP', 'free', 'The lamp never jumps by less than this'],
  ],
  start: `# The average of the last five readings is calmer than one reading.
last = []
while is_open():
    last.append(next_reading())
    if len(last) > 5:
        last.pop(0)
    say(sum(last) / len(last))
`,
  setup(r, w) {
    const N = [300, 1200, 4000][w], sd = [.7, 1.2, 5.5][w], hum = [0, 11, 7][w], real: number[] = [], age: number[] = [], raw: number[] = [], ph = r.rnd() * 6.283; let v = Math.round(within(r, 30, 80)), a = 0, left = Math.round(within(r, 60, 200));
    for (let i = 0; i < N; i++) { if (left-- <= 0) { const up = v < 35 || (v < 85 && r.rnd() < .5); v += (up ? 1 : -1) * Math.round(within(r, 15, 28)); a = 0; left = Math.round(within(r, 60, 200)) } real.push(v); age.push(a++); raw.push(Math.round(10 * (v + hum * Math.sin(2 * Math.PI * i / HUM + ph) + bell(r, sd))) / 10) }
    r.world = { N, free: N - Math.ceil(N * clean.need[w]), real, age, raw, i: -1, open: false, said: [] as number[], off: 0, offN: 0, shaky: 0, slow: 0, late: 0, skipped: 0 }; r.total = N; r.dawn = N * PACE + 2 * SLOW;
  },
  consts: () => ({ HUM, JUMP: 15 }),
  api: r => {
    const w = r.world, skipped = () => { if (!w.open) return; w.open = false; w.said[w.i] = w.said[w.i - 1] ?? 0; w.skipped++; r.lost++; r.blame(`reading ${w.i + 1} came and you said nothing`) };
    return {
      clock: () => r.vm.now,
      next_reading: () => { r.spend(1); skipped(); if (r.left <= 0) return null; const at = ++w.i * PACE, d = at - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } w.open = true; return new Flt(w.raw[w.i]) },
      say: (_v, [x]) => {
        const y = num(x, 'the brightness'); if (!w.open) raise('RuntimeError', w.i < 0 ? 'take a reading first, with next_reading()' : 'you have already said something for this reading. Call next_reading()'); r.spend(2); w.open = false; const i = w.i, e = Math.min(100, Math.abs(y - w.real[i])), wait = r.vm.now - i * PACE, free = w.age[i] < GRACE; w.said[i] = Math.max(-20, Math.min(140, y)); if (!free) { w.off += e; w.offN++ }
        if (wait > SLOW) { w.late++; r.late++; r.blame(`you spoke ${wait} ticks after reading ${i + 1}. Your program is slower than the readings`); return null }
        if (free || e <= WITHIN) { r.good++; if (i % 40 === 0) r.emit('light', { road: Math.floor(i / 40) % 40 }); return null }
        const before = w.real[i - w.age[i] - 1], slow = before !== undefined && w.age[i] < 80 && (y - w.real[i]) * (before - w.real[i]) > 0 && Math.abs(y - w.real[i]) > 3 && w.said.slice(i - 3, i).every((s: number) => (s - w.real[i]) * (before - w.real[i]) > 0);
        r.lost++; if (slow) { w.slow++; r.blame(`${w.age[i]} readings after the jump from ${before} to ${w.real[i]} you still said ${y.toFixed(1)}`) } else { w.shaky++; r.blame(`the lamp stood still at ${w.real[i]} and you said ${Math.abs(y) < 1e6 ? y.toFixed(1) : 'something else'}`) } if (i % 40 === 0) r.emit('dark', { road: Math.floor(i / 40) % 40 }); return null;
      },
    };
  },
  view: r => {
    const w = r.world, to = Math.max(0, w.said.length), from = Math.max(0, to - 78);
    return [
      { kind: 'line', label: 'Solid: what you said. Dashed: the lamp', v: w.said.slice(from, to).map((x: number) => Math.round(x * 10) / 10), v2: w.real.slice(from, to), max: 100 },
      { kind: 'line', label: 'What the light cell gave you, the same readings', v: w.raw.slice(from, to), max: 100 },
      { kind: 'bars', label: `Wrong so far, of ${to} readings. ${w.free} are allowed in the whole night`, v: [w.shaky, w.slow, w.late + w.skipped], names: ['shaky', 'behind a jump', 'spoken late'], max: Math.max(20, w.free), bad: [0, 1, 2].filter(i => [w.shaky, w.slow, w.late + w.skipped][i] > w.free / 2) },
    ];
  },
  hints: [
    'At Midnight your line swings in an even wave although the lamp stands still. Try all lengths from 5 to 16 and watch the first bar, "shaky". It does not simply get shorter. Which two lengths are the best, and why?',
    'An average over one whole wave holds as much up as down, so the hum is gone. For the heavy noise you need many more readings. Try 40. The first bar falls, and the second one grows: after each jump, most of your 40 readings are about a lamp that is no longer there. Must the length always be the same?',
    'While the lamp stands still, every reading helps, so let the average grow longer and longer. After a jump, every older reading hurts. So watch for the jump: compare the average of the last HUM readings with the long one. When they are too far apart to be noise, throw all the old readings away and begin again. JUMP tells you how far apart a real jump must take them.',
    'from collections import deque\nrecent = deque()      # the last HUM readings\nshort = 0             # their sum\ntotal = count = 0     # everything since the last jump\nwhile is_open():\n    x = next_reading()\n    # put x into recent and short,\n    # and take the oldest one out\n    total += x\n    count += 1\n    if len(recent) == HUM and abs(...) > ...:\n        # a jump: forget everything\n        ...\n    say(total / count)',
  ],
  card: {
    name: 'Moving average (an FIR filter), delay, and change detection',
    plain: 'An average over the last n readings makes random noise smaller by the root of n, but it runs about n / 2 readings behind. No fixed length is both calm and quick. If you can notice a real change, you can have a long memory between changes and a short one after them.',
    work: 'Every smoothed curve on a dashboard has this delay, and so do the moving averages on a price chart: the smoother the line, the older its news. An FIR filter (finite impulse response) is the same thing with a weight for each reading. Equal weights are deaf to any wave that fits a whole number of times into the window, which is why your short window has the length of the hum. Throwing the past away after a jump is a small version of what alarm systems do under names such as CUSUM. Real signals also drift slowly, and then the long memory needs a limit.',
    practise: 'LeetCode 346 Moving Average from Data Stream, 239 Sliding Window Maximum. Then plot a noisy step in Python with averages over 5, 20 and 80 readings and measure how many readings each one needs to reach half of the step.',
    say: 'Your alert uses a 10 minute average and it fires late. Somebody proposes 1 minute. What do you lose, and what could you do instead of choosing a number?',
    twist: 'level += 0.1 * (x - level) needs no list at all. How long is its memory, in readings? What would you change in it to forget quickly after a jump?',
  },
  found: [
    'Eleven boats come in through the noise, one behind the other, each at the right distance from the rocks. Nobody on them knows that there was any noise.',
    'Mirela turns the light cell a little further out, past the bay, until it points at the Far Light. The needle crackles. "Weak," she says. "Weak and late and full of wind. But you have seen it now: under all that, it holds still, and then it changes, and then it holds still again. That is not a broken lamp. That is somebody."',
  ],
};

export const sigA: Night[] = [looks, notes, clean];
