import { List, raise, Tuple, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Run } from '../run.ts';
import { VILLAGES, shuffle, gap, int, num, method, Flt, Host, W } from '../kit.ts';

const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** A bell-shaped random number around 0 with spread 1. */
const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const round = (x: number, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const settle = (r: Run, l: Letter, ok: boolean, why: string) => { if (ok) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) } };

// ---------- best-line ----------
const NEAR = 1, MISS = 12;
type Station = { name: string; size: number; tilt: number[]; shift: number[]; turn: number; seen: { z: number; truth: number; guess: number }[]; off: number[] };

// ---------- seen-before ----------
const TOP = 9, HALF = .5, CALMS = Array.from({ length: 25 }, (_, i) => 10 ** (-3 + i / 4));
/** The first ten Chebyshev shapes at this hour: flat, a slope, one bend, two bends... */
const known = new Map<number, number[]>();
const shapes = (hour: number) => { const old = known.get(hour); if (old) return old; const x = Math.max(-1, Math.min(1, hour / 12 - 1)), t = [1, x]; while (t.length <= TOP) t.push(2 * x * t[t.length - 1] - t[t.length - 2]); if (known.size < 4000) known.set(hour, t); return t };
const at = (w: number[], hour: number) => shapes(hour).reduce((s, t, i) => s + t * w[i], 0);
/** Ridge regression: least squares plus calm * j*j * w[j]**2 for each shape j. Solves the normal equations. */
const fit = (notes: number[][], calm: number) => {
  const n = TOP + 1, m = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (const [h, y] of notes) { const t = shapes(h); for (let i = 0; i < n; i++) { for (let j = i; j < n; j++) m[i][j] += t[i] * t[j]; m[i][n] += t[i] * y } }
  for (let i = 0; i < n; i++) { for (let j = 0; j < i; j++) m[i][j] = m[j][i]; m[i][i] += calm * i * i + 1e-6 }
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) { const f = m[k][i] / m[i][i]; for (let j = i; j <= n; j++) m[k][j] -= f * m[i][j] }
  const w = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = m[i][n]; for (let j = i + 1; j < n; j++) s -= m[i][j] * w[j]; w[i] = s / m[i][i] } return w as number[];
};
const HOURS = Array.from({ length: 47 }, (_, i) => (i + 1) / 2);
/** Root of the mean squared distance between two curves over the whole day. */
const apart = (a: number[], b: number[]) => { const d = a.map((x, i) => x - b[i]); return Math.sqrt(mean(HOURS.map(h => at(d, h) ** 2))) };
const readNotes = (x: Val): number[][] => {
  if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `draw() needs a list of notes, not ${typeName(x)}`); if (x.a.length < 2) raise('ValueError', 'draw() needs at least 2 notes'); if (x.a.length > 200) raise('ValueError', `draw() takes at most 200 notes, not ${x.a.length}`);
  return x.a.map((p: Val) => { if (!(p instanceof Tuple || p instanceof List) || p.a.length !== 2) raise('TypeError', `each note must be a pair (hour, warmth), not ${typeName(p)}`); const h = num(p.a[0], 'the hour'), y = num(p.a[1], 'the warmth'); if (h < 0 || h > 24) raise('ValueError', `the hour must be between 0 and 24, not ${h}`); if (Math.abs(y) > 1e4) raise('ValueError', `a warmth of ${y} degrees cannot be right`); return [h, y] });
};
const paper = (notes: number[][], mine: number[], real: number[], ok: boolean) => {
  const wide = 48, high = 20, v = Array(wide * high).fill(0), all = [...notes.map(n => n[1]), ...HOURS.map(h => at(real, h))], lo = Math.min(...all) - 1, hi = Math.max(...all) + 1, put = (h: number, y: number, s: number) => { const c = Math.min(wide - 1, Math.floor(h * 2)), k = Math.floor((hi - y) / (hi - lo) * high); if (k >= 0 && k < high) v[k * wide + c] = s };
  for (let c = 0; c < wide; c++) put(c / 2, at(real, c / 2 + .25), 4); for (let c = 0; c < wide; c++) put(c / 2, at(mine, c / 2 + .25), ok ? 2 : 3); for (const [h, y] of notes) put(h, y, 1); return v as number[];
};

// ---------- rare-fever ----------
const HOT = 100, ROWS = 14;
const heatOf = (r: Run, sick: boolean) => Math.max(0, Math.min(HOT - 1, Math.round(sick ? 62 + 10 * bell(r) : 40 + 10 * bell(r))));
const thick = (x: number, m: number, s: number) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / s;

// ---------- twenty-questions ----------
const SKIES = ['calm', 'rain', 'fog', 'gale', 'snow', 'hail', 'frost', 'thunder', 'drizzle', 'sleet', 'dust', 'thaw'];
const SIGNS = ['Is the smoke lying low?', 'Are the swallows flying low?', 'Is the big door sticking?', 'Is there a ring around the moon?', 'Is the cat on the stove?', 'Do the hills look close?', 'Are the bees at home?', 'Is the rope tight?', 'Is the soot falling?', 'Are the cows lying down?', 'Is the well low?', 'Do the stairs creak?', 'Is the salt damp?', 'Is the moss dark?', 'Are the crows on the ground?', 'Is the bell flat?', 'Does the soup taste thin?', 'Is the glass falling?', 'Are the pine cones shut?', 'Is the spider awake?', 'Does the left knee ache?', 'Is the river loud?', 'Is the milk sour?', 'Are the stars shaking?'];

export const mlA: Night[] = [
  {
    id: 'best-line', place: 'ridge', words: ['Close enough', 'Too far off', 'Not asked yet'],
    title: 'Two knobs', job: 'Guess the warmth from a dial, and learn from every miss', need: [.6, .75, .75], sizes: ['2 stations, 160 visits', '12 stations, 1,320 visits', '40 stations, 5,000 visits'], par: 4791,
    brief: ['On the ridge stands the weather house. Agnes Thorne keeps it. She says "probably" and means a number.',
      'Every station in the hills has one dial. Its needle moves with the warmth, along a straight line: warmth = tilt * dial + shift. Nobody knows the tilt and the shift, and each station has its own. Guess the warmth from letter.dial. Agnes then tells you the real warmth, so every miss can teach you something. A guess within 1 degree counts.',
      'The dials were built by different people. One needle moves by hundreds, another by hundredths. They all tremble a little, so one visit never tells the whole truth. And some time in the night, somebody knocks against the dial, and its line is suddenly a new one.'],
    calls: [...W, ['letter.station, letter.dial', 'part of the letter', 'Which station it is, and what its needle shows'], ['report(letter, guess)', '10 ticks', 'Give Agnes your guess. She answers with the real warmth']],
    start: `# Each station has a line with two knobs:
#     warmth = tilt * dial + shift
knobs = {}    # most days are near 20 degrees

while is_open():
    wait()
    letter = take()
    tilt, shift = knobs.get(letter.station, (0, 20))
    guess = tilt * letter.dial + shift
    real = report(letter, guess)
    # Too low? Turn both knobs up a little. Too high? Down.
    if real > guess:
        nudge = 0.2
    else:
        nudge = -0.2
    knobs[letter.station] = (tilt + nudge, shift + nudge)
`,
    setup(r, w) {
      const S = [2, 12, 40][w], n = [160, 1320, 5000][w], lo = [.5, .1, .02][w], hi = [.5, 12, 400][w];
      const st: Station[] = shuffle(VILLAGES.slice(), r.rnd).slice(0, S).map((name, i) => { const size = lo * (hi / lo) ** (i / Math.max(1, S - 1)), s = r.rnd() < .5 ? -1 : 1, t = s * (w ? between(r, 4, 7.5) : between(r, .2, .4)), c = w ? between(r, 14, 26) : pick(r, [-1, 1]) * between(r, .8, 2) + 20; return { name, size, tilt: [t / size, -t / size], shift: [c, c + (c < 20 ? 1 : -1) * between(r, 4, 8)], turn: w ? between(r, .35, .65) : 2, seen: [], off: [] } });
      const g = 150, end = n * g; let t = 0; r.world = { st, by: new Map(), focus: st[0], turn: 0, off: 0 };
      for (let i = 0; i < n; i++) { const s = pick(r, st), f = i / n, z = between(r, -1.7, 1.7), dial = +(z * s.size).toPrecision(4), a = s.tilt[+(f > s.turn)], c = s.shift[+(f > s.turn)], l = r.letter(t, t + 5000, VILLAGES.indexOf(s.name), { station: s.name, dial: new Flt(dial) }); delete l.h.at.due; r.world.by.set(l, { s, z, truth: round(a * dial + c + .4 * bell(r)) }); t += 1 + gap(r, g) } r.dawn = Math.max(t, end) + 8000;
    },
    api: r => ({
      report: (_v, [h, x]) => {
        const l = r.held(h, 'report'), w = r.world, { s, z, truth } = w.by.get(l); const raw = x instanceof Flt && x.f !== x.f ? NaN : num(x, 'the guess'), off = Number.isFinite(raw) ? Math.abs(raw - truth) : Infinity; r.spend(10); w.off += Math.min(off, 100);
        keep(s.seen, { z, truth, guess: Number.isFinite(raw) ? raw : 1e9 }, 14); keep(s.off, Math.min(off, MISS), 8);
        settle(r, l, off <= NEAR, Number.isFinite(raw) ? `the guess for ${s.name} was ${off > 1e4 ? 'more than 10,000' : round(off, 1)} degrees off` : `the guess for ${s.name} was ${raw !== raw ? 'nan' : raw > 0 ? 'inf' : '-inf'}, which is no longer a number you can use`);
        if (++w.turn % Math.ceil(r.total / 40) === 0) { let bad = -1; for (const q of w.st) if (q.seen.length > 5) { const m = mean(q.off); if (m > bad) { bad = m; w.focus = q } } }
        return new Flt(truth);
      },
    }),
    score: r => Math.round(r.world.off), unit: 'degrees of error in all',
    view: r => {
      const w = r.world, s: Station = w.focus, wide = 35, high = 17, v = Array(wide * high).fill(0), put = (z: number, y: number, c: number) => { const k = Math.max(0, Math.min(high - 1, Math.round((40 - y) / 40 * (high - 1)))); v[k * wide + Math.round((z + 1.7) / 3.4 * (wide - 1))] = c };
      for (const p of s.seen) { put(p.z, p.truth, 4); put(p.z, p.guess, Math.abs(p.guess - p.truth) <= NEAR ? 2 : 3) }
      const off = w.st.map((q: Station) => round(mean(q.off)));
      return [
        { kind: 'grid', label: `${s.name}: dial from left to right, warmth from bottom to top. The real warmth and your last guesses. A guess at the edge is far outside`, w: wide, v },
        { kind: 'bars', label: `How far off you are at each station lately, in degrees. The needles on the left move least (${w.st[0].size < 1 ? round(w.st[0].size * 1.7, 2) : 'up to 2'}), on the right most`, v: off, max: MISS, limit: NEAR, bad: off.flatMap((x: number, i: number) => x > NEAR ? [i] : []), mark: [w.st.indexOf(s)] },
        { kind: 'line', label: `The last visits to ${s.name}: your guess, and the real warmth`, v: s.seen.map(p => Math.max(0, Math.min(60, p.guess))), v2: s.seen.map(p => p.truth), max: 60 },
      ];
    },
    hints: ['Look at the bars for all the stations. On which side do you never arrive, and on which side do your guesses jump about?',
      'A miss of 10 degrees and a miss of 0.1 now turn the knobs by the same amount. Should they? And when the needle shows a number below zero, turning the tilt up makes the guess go down. What should decide how far each knob turns, and which way?',
      'Turn the shift by step * miss, and the tilt by step * miss * dial. That is the direction in which the squared miss falls fastest. Now see what one turn does to the same guess: the new miss is miss * (1 - step * (dial * dial + 1)). With step 0.1 and a dial of 2, it halves. What happens with a dial of 200? And with 0.02, how fast does the tilt move at all?',
      '# Give each knob a step that fits its own size.\n# For each station, remember also how big its dial * dial usually is:\nn = n + 1\nsize = size + (x * x - size) / n     # a running mean\nmiss = real - guess\nshift = shift + RATE * miss\ntilt = tilt + ...                     # the same RATE, but measured in "size"'],
    card: { name: 'Gradient descent, with scaled inputs', plain: 'Guess, measure the miss, and move every knob a little in the direction that makes the squared miss smaller. The size of the input decides how big a step is safe.', work: 'Neural networks learn this way, with millions of knobs. Learning from one example at a time, as you did, is called stochastic gradient descent, and your RATE is the learning rate. This is why people scale their inputs before training, and why Adam keeps a separate step size for every weight (that alone would not save you here: its steps are all about equally long, and one of your tilts needs steps thousands of times longer than another). For a line with one dial there is also an exact formula. Kept over everything since dusk, it still believes in the old line after somebody knocks the dial. Kept over recent visits only, it does very well.', practise: 'In plain Python: fit a line to 100 invented points twice, once with gradient descent and once with the exact formula. Then multiply all inputs by 1,000 and run both again.', say: 'Your training loss turns into nan after 50 steps. What do you check first, and why does a smaller learning rate help?', twist: 'Your dials swing around 0. A pressure dial shows about 1,000 and moves by 10. Dividing by its size is not enough. What must you subtract first, and why?' },
    found: ['Smoke rises from the chimney of the weather house. The kettle on the stove is full, and still warm. Agnes has only just come in.', 'Somebody has oiled the oldest dial. On its back plate is a small scratched mark: a lamp with two flames.'],
  },
  {
    id: 'seen-before', place: 'yard', words: ['Held up', 'Fell apart', 'Waiting'],
    title: 'The curve that knew everything', job: 'Draw one curve that is right about tomorrow', need: [.85, .66, .66], sizes: ['8 villages', '60 villages', '160 villages'], par: 117,
    brief: ['Each village has kept notes: at this hour, it was this warm. Agnes needs one curve for each village that says how warm any hour will be from now on. "Probably," she adds.',
      'draw(notes, calm) finds the curve that fits the notes best. With calm at 0 it may bend as much as it likes. With calm at 0.01 it bends a little less, and at 30 it is almost straight. Some people read their glass badly, and some villages really do have wild days. Nobody writes down which is which.',
      'A curve holds up if it is at most half a degree worse than the best curve draw() could have made from the same notes. Send it before letter.due.'],
    calls: [...W, ['letter.notes', 'part of the letter', 'A list of (hour, warmth) pairs, sorted by hour. Reading one costs 1 tick'], ['draw(notes, calm=0)', '10 ticks + 1 a note', 'Draw the best curve through these notes. A higher calm makes it bend less'], ['curve.guess(hour)', 'part of the curve', 'The warmth this curve expects at an hour'], ['send(letter, curve)', '10 ticks', 'Send your curve. Returns how many degrees it was off']],
    start: `# Draws the curve that fits the old notes best.
while is_open():
    wait()
    letter = take()
    curve = draw(letter.notes)
    send(letter, curve)
`,
    setup(r, w) {
      const n = [8, 60, 160][w], g = [45000, 18000, 18000][w]; let t = 0; r.world = { by: new Map(), curves: new Map(), last: null, old: [], new: [], bars: [], sum: 0 };
      for (let i = 0; i < n; i++) {
        const kind = w ? Math.floor(r.rnd() * 3) : 2, [top, amp, noise] = [[1, 5, 5], [3, 5, 2.2], [8, 4, .5]][kind], real = [15, ...Array.from({ length: TOP }, (_, j) => j < top ? pick(r, [-1, 1]) * amp * between(r, .5, 1) : 0)], m = Math.round(w ? between(r, 24, 44) : between(r, 40, 48));
        const notes = Array.from({ length: m }, () => round(between(r, 0, 24), 1)).sort((a, b) => a - b).map(h => [h, round(at(real, h) + (w ? noise : .3) * bell(r), 1)]), best = Math.min(...CALMS.map(c => apart(fit(notes, c), real)));
        const l = r.letter(t, t + [60000, 45000, 45000][w], Math.floor(r.rnd() * 40), { village: pick(r, VILLAGES), notes: new List(notes.map(([h, y]) => new Tuple([new Flt(h), new Flt(y)]))) }); r.world.by.set(l, { real, notes, best }); t += Math.round(g * between(r, .7, 1.3));
      } r.dawn = t + 60000;
    },
    api: r => ({
      draw: (_v, [x, c]) => {
        const notes = readNotes(x), calm = c === undefined ? 0 : num(c, 'calm'); if (!(calm >= 0)) raise('ValueError', 'calm cannot be less than 0'); r.spend(10 + notes.length); const w = fit(notes, Math.min(calm, 1e12));
        const h = new Host('curve', { calm: c === undefined ? 0 : c, guess: method('guess(hour)', (_vm, [q]) => new Flt(at(w, num(q, 'the hour')))) }); r.world.curves.set(h, w); return h;
      },
      send: (_v, [h, c]) => {
        const l = r.held(h), w = r.world, mine = w.curves.get(c); if (!mine) raise('TypeError', `send() needs a curve from draw(), not ${typeName(c)}`); r.spend(10); const { real, notes, best } = w.by.get(l), off = apart(mine, real), ok = off <= best + HALF;
        w.sum += Math.min(off, 50); w.last = { v: paper(notes, mine, real, ok), ok, name: l.h.at.village }; keep(w.old, round(Math.min(12, Math.sqrt(mean(notes.map((p: number[]) => (at(mine, p[0]) - p[1]) ** 2))))), 60); keep(w.new, round(Math.min(12, off)), 60); keep(w.bars, round(Math.min(4, off - best)), 40);
        settle(r, l, ok, `the curve for ${l.h.at.village} was ${round(off, 1)} degrees off. A curve ${round(best, 1)} degrees off was possible with the same notes`); return new Flt(round(off));
      },
    }),
    score: r => Math.round(100 * r.world.sum / r.total), unit: 'hundredths of a degree off, on average',
    view: r => {
      const w = r.world; if (!w.last) return [{ kind: 'cells', label: 'No curve has been sent yet', v: [null] }];
      return [
        { kind: 'grid', label: `${w.last.name}: the old notes, your curve, and the real shape of the day`, w: 48, v: w.last.v },
        { kind: 'line', label: 'Your curves: how far off on the old notes, and how far off tomorrow', v: w.old.slice(), v2: w.new.slice() },
        { kind: 'bars', label: 'Degrees worse than the best curve that was possible', v: w.bars.slice(), max: 4, limit: HALF, bad: w.bars.flatMap((x: number, i: number) => x > HALF ? [i] : []) },
      ];
    },
    hints: ['Compare the two histories on the board. On the old notes your curves are almost perfect. What about the days after?',
      'A curve that may bend freely goes to every note, and also to every mistake in the notes. So a small error on the old notes proves nothing. Which notes could give you an honest answer?',
      'Hide some of the notes before you draw. Draw from the others, then see how far the curve is from the hidden ones. Do that for several values of calm. One small group of hidden notes can be lucky or unlucky, and the notes are sorted by hour, so think about which ones you hide.',
      'CALMS = [0.001, 0.01, 0.1, 1, 10]\n\n# For one value of calm:\n#   for part in range(5):\n#       hidden = notes[part::5]\n#       shown  = all the others\n#       curve  = draw(shown, calm)\n#       add up (curve.guess(hour) - warmth) ** 2 over ...\n# Keep the calm with the smallest sum.\n# Then draw once more. With which notes?'],
    card: { name: 'Overfitting, cross-validation and regularisation', plain: 'A model can learn its old examples by heart, mistakes included. Judge it only on examples it has not seen, and make it pay for being complicated.', work: 'Every serious model is chosen this way. calm is the strength of a penalty on the weights: ridge regression, called weight decay in neural networks. Here the penalty is higher for shapes with more bends. The usual version charges all weights the same. Hiding each fifth in turn is 5-fold cross-validation. Hiding single notes is also honest, but it needs one drawing for each note.', practise: 'In plain Python: fit 15 noisy points of a sine curve with polynomials of degree 1 to 12. Print the error on those points and on 15 new ones, side by side.', say: 'Training error is 1% and validation error is 20%. What is going on, and which three things would you try?', twist: 'You tried 500 settings and kept the one with the best score on the hidden notes. Can you still trust that score? What is a third group of notes for?' },
    found: ['Agnes pins your curves to the wall. "This one is wrong about yesterday," she says, pleased. "Probably that is why it is right about tomorrow."', 'One old curve on the wall goes through every single point, up and down like a saw. Later somebody drew a calm line over it, in pencil. It goes through almost none of the points, and it was right for years.'],
  },
  {
    id: 'rare-fever', place: 'office', words: ['Right', 'Wrong', 'Still to decide'],
    title: 'Ninety-nine right', job: 'Decide who gets a nurse tonight', need: [.5, .5, .5], sizes: ['80 people', '900 people', '5,000 people'], par: 14233,
    brief: ['There is a winter fever in the valley, and it follows the cold wind. So the weather house looks after that too. About one person in a hundred has it. Agnes holds a fever glass near each person and reads a heat from 0 to 99. Sick people are usually hotter. Not always.',
      'For each person, send a nurse with visit(letter) or do not, with leave(letter). A nurse costs letter.trip coins, and to a far village she is expensive. A sick person who is left alone, or reached after letter.due, costs letter.harm coins. BOOK holds old cases with their heat, and whether they were sick. The first person comes after a quiet evening. That is time enough to read the book a few times, but not a few hundred times.',
      'The counter shows how many of your decisions were right. Agnes does not look at the counter. She looks at the coins, and you have BUDGET.'],
    calls: [...W, ['letter.heat', 'part of the letter', 'What the fever glass shows, from 0 to 99'], ['letter.trip, letter.harm', 'part of the letter', 'Coins for a nurse, and coins if a sick person is left alone'], ['BOOK', '1 tick a page', 'Old cases, a list of pairs (heat, sick)'], ['BUDGET', 'free', 'The coins you may spend tonight, trips and harm together'], ['visit(letter)', '10 ticks', 'Send a nurse. Returns True if the person was sick'], ['leave(letter)', '3 ticks', 'Do not send a nurse']],
    start: `# Most people are healthy, so nobody needs a nurse.
while is_open():
    wait()
    letter = take()
    leave(letter)
`,
    setup(r, w) {
      // Half of the villages are far away, where a nurse costs nearly as much as the harm, and half are next door.
      const dear = (u: number) => u < .5 ? .2 + 1.2 * u : 2.2 + 1.2 * (u - .5), n = [80, 900, 5000][w], rate = [.025, .015, .012][w], pages = [400, 3000, 8000][w], kinds = [1, 4, 10][w];
      const book: [number, boolean][] = Array.from({ length: pages }, () => { const s = r.rnd() < rate; return [heatOf(r, s), s] });
      const prices = shuffle(Array.from({ length: kinds }, (_, i) => { const harm = Math.round(between(r, 300, 700)); return w ? [Math.max(1, Math.round(harm / 10 ** dear((i + r.rnd()) / kinds))), harm] : [40, 50] }), r.rnd), g = [60, 60, 60][w]; let t = [50000, 60000, 150000][w], ideal = 0;
      const sick = new Map<Letter, boolean>(); for (let i = 0; i < n; i++) { const s = r.rnd() < rate, heat = heatOf(r, s), k = Math.floor(r.rnd() * kinds), [trip, harm] = prices[k], a = rate * thick(heat, 62, 10), p = a / (a + (1 - rate) * thick(heat, 40, 10)); ideal += p * harm > trip ? trip : s ? harm : 0; sick.set(r.letter(t, t + [60000, 150000, 360000][w], k, { village: VILLAGES[k], heat, trip, harm }), s); t += 1 + gap(r, g) }
      r.dawn = t + 370000; r.world = { book: new List(book.map(([h, s]) => new Tuple([h, s]))), sick, last: [], rare: [], coins: 0, budget: Math.round(ideal * [1.3, 1.45, 1.3][w] + [60, 0, 0][w]), n: [0, 0, 0, 0], hist: [0], step: Math.ceil(n / 70), ideal };
    },
    consts: r => ({ BOOK: r.world.book, BUDGET: r.world.budget }),
    api: r => {
      const act = (h: Val, f: string, cost: number, go: boolean) => { const l = r.held(h, f), w = r.world, s = w.sick.get(l); r.spend(cost); const late = r.vm.now > l.due; w.coins += go ? l.h.at.trip : 0; if (s && (!go || late)) w.coins += l.h.at.harm; w.n[(s ? 0 : 2) + (go ? 0 : 1)]++; const row = Math.max(0, Math.min(ROWS - 1, Math.floor((2.9 - Math.log10(l.h.at.harm / l.h.at.trip)) / 2.9 * ROWS))); keep(s ? w.rare : w.last, [row * 50 + Math.floor(l.h.at.heat / 2), s ? go ? 4 : 3 : go ? 2 : 1], s ? 60 : 300); settle(r, l, s === go, s ? `a sick person in ${l.h.at.village} was left alone, and that cost ${l.h.at.harm} coins` : `a nurse walked to a healthy person in ${l.h.at.village}`); if (s && !go) r.emit('dark', { road: l.road }); if ((w.n[0] + w.n[1] + w.n[2] + w.n[3]) % w.step === 0) w.hist.push(w.coins); return s };
      return { visit: (_v, [h]) => act(h, 'visit', 10, true), leave: (_v, [h]) => { act(h, 'leave', 3, false); return null } };
    },
    judge: r => { const w = r.world, [a, b] = w.n; return w.coins > w.budget ? `${w.coins.toLocaleString('en')} coins spent and the budget was ${w.budget.toLocaleString('en')}. ${b} of ${a + b} sick people were left alone` : '' },
    score: r => r.world.coins, unit: 'coins',
    view: r => {
      const w = r.world, [a, b, c, d] = w.n, pc = (x: number, y: number) => y ? Math.round(100 * x / y) : 0, map = Array(50 * ROWS).fill(0); for (const [i, c] of [...w.last, ...w.rare]) map[i] = c;
      return [
        { kind: 'bars', label: 'Out of 100', names: ['decisions that were right', 'sick people who got a nurse', 'nurses who found a sick person'], v: [pc(a + d, a + b + c + d), pc(a, a + b), pc(a, a + c)], max: 100, bad: a + b && pc(a, a + b) < 50 ? [1] : [] },
        { kind: 'line', label: `Coins spent. The budget is ${w.budget.toLocaleString('en')}`, v: w.hist.slice(-80), limit: w.budget },
        { kind: 'grid', label: 'The last people. To the right: hotter. Up: the nurse is cheap next to the harm. Bright: you sent her to a healthy person. Green: she found a sick one. Red: sick, and left alone', w: 50, v: map },
      ];
    },
    hints: ['Your counter says 99 of 100 are right. Now look at the second bar. How many of the sick people did you find?',
      'There are two ways to be wrong, and they do not cost the same. If a nurse costs 2 coins and a lonely fever costs 500, how sure must you be before you send her? And if she costs 300?',
      'Draw a line on the glass: at this heat or above, a nurse goes. For any line, the book can tell you what it would have cost: every visit at or above the line costs trip, every sick person below it costs harm. Different prices need different lines.',
      '# Read the book once and count:\n#   healthy[heat] and sick[heat], for heat 0 to 99\n\ndef find_line(trip, harm):\n    # line at 0: everybody gets a nurse\n    cost = trip * (all pages)\n    # move the line up by one heat at a time.\n    # Who no longer gets a nurse? What do you save, what do you pay?\n    ...\n    # return the line with the lowest cost\n\n# Remember the line for each pair of prices.'],
    card: { name: 'Precision, recall and a threshold chosen by cost', plain: 'When something is rare, being right most of the time means nothing. Count the two kinds of mistakes apart, give each its price, and put the line where the total is lowest.', work: 'Fraud alarms, medical tests, spam filters and moderation. Recall is the share of the sick that you found (your second bar). Precision is the share of your visits that found a sick person (your third bar). A cheaper line often has a lower accuracy, as yours did tonight. If you know the real chance of fever, the rule is short: send the nurse when chance * harm is more than trip.', practise: 'LeetCode 2483 Minimum Penalty for a Shop is the same sweep of a line. Then take any table of scores and labels and print precision and recall for ten thresholds.', say: 'A fraud model has 99.5% accuracy. Why is that not enough to know if it is any good, and what do you ask for?', twist: 'Next month the fever is ten times as common, and the glass is the same. Which must move: the line, the recall at the old line, or the precision at the old line?' },
    found: ['A nurse comes back at dawn with snow on her shoulders. She walked to six healthy people and one sick child. "Good trade," she says.', 'In the old fever book, one winter has only the word "healthy", page after page. Beside it is a list of nine names in a different hand. The corner of the page has the lamp with two flames.'],
  },
  {
    id: 'twenty-questions', place: 'ridge', words: ['Named right', 'Wrong or late', 'Waiting'],
    title: 'The shortest talk', unit: 'questions asked', score: r => r.world.count.reduce((a: number, b: number) => a + b, 0), job: 'Name the sky with as few questions as you can', need: [.9, .88, .88], sizes: ['20 skies, 6 signs', '200 skies, 14 signs', '1,200 skies, 24 signs'], par: 4362,
    brief: ['Tonight the people in the valley want to know what the sky will do. Outside the weather house there are signs: the smoke, the cat, the rope, the soup. Each one can be yes or no. To look at one you must put on your coat and walk, and that takes 300 ticks.',
      'BOOK holds old skies: all their signs, and what the sky became. For each letter, look at signs with ask(letter, q), and then say(letter, sky). You must be right for almost nine of ten, before letter.due.',
      'The first letter comes some time after dusk, so you can read the book before that. A few pages have a mistake in them. And some of these signs, Agnes says, probably never meant anything.'],
    calls: [...W, ['BOOK', '1 tick a page', 'Old skies, a list of pairs (signs, sky). signs is a text such as "ynny"'], ['SIGNS', 'free', 'The questions, a list of texts. Question 0 belongs to signs[0]'], ['ask(letter, q)', '300 ticks', "Go and look at sign number q. Returns 'y' or 'n'"], ['say(letter, sky)', '5 ticks', 'Name the sky, such as "fog"']],
    start: `# Goes down the list of signs until only one sky is left.
while is_open():
    wait()
    letter = take()
    pages = BOOK
    q = 0
    while q < len(SIGNS) and len({sky for signs, sky in pages}) > 1:
        seen = ask(letter, q)
        pages = [p for p in pages if p[0][q] == seen]
        q = q + 1
    if pages:
        say(letter, pages[0][1])
    else:
        say(letter, "calm")
`,
    setup(r, w) {
      const n = [20, 200, 1200][w], Q = [6, 14, 24][w], use = [5, 7, 9][w], K = [5, 8, 12][w], pages = [60, 500, 900][w], slip = [0, .01, .01][w], skies = SKIES.slice(0, K), odds = skies.map((_, i) => 1 / (1 + i * .35)), sumO = mean(odds) * K;
      // Each sky has its own habits on the useful signs: always yes, always no, or it does not care. The other signs mean nothing.
      const spot = shuffle(Array.from({ length: Q }, (_, i) => i), r.rnd).slice(0, use); let habits: number[][] = []; const clash = (a: number[], b: number[]) => a.filter((x, i) => x !== b[i] && x !== .5 && b[i] !== .5).length;
      for (let tries = 0; habits.length < K; tries++) { const h = Array.from({ length: use }, () => r.rnd() < .25 ? .5 : r.rnd() < .5 ? 1 : 0); if (habits.every(x => clash(x, h) >= (tries < 4000 ? 2 : 1))) habits.push(h) }
      const free = Array.from({ length: Q }, () => between(r, .42, .58)), sky = () => { let u = r.rnd() * sumO, k = 0; while (k < K - 1 && (u -= odds[k]) > 0) k++; const s = free.map(p => r.rnd() < p); spot.forEach((q, i) => { const h = habits[k][i]; s[q] = h === .5 ? r.rnd() < .5 : (h === 1) !== (r.rnd() < slip) }); return [s.map(x => x ? 'y' : 'n').join(''), skies[k]] };
      const book = Array.from({ length: pages }, sky), g = [2700, 1500, 1700][w]; let t = 0; const signs = shuffle(SIGNS.slice(), r.rnd).slice(0, Q), cat = signs.indexOf('Is the cat on the stove?'), dull = signs.findIndex((_, i) => !spot.includes(i)); if (spot.includes(cat)) [signs[cat], signs[dull]] = [signs[dull], signs[cat]]; // the cat never knows
      r.world = { Q, spot, skies, signs, pages: book, book: new List(book.map(x => new Tuple(x))), by: new Map(), count: Array(Q).fill(0), hist: [], talk: [], cur: null, open: book };
      t = [5000, 80000, 270000][w]; for (let i = 0; i < n; i++) { const [s, k] = sky(), l = r.letter(t, t + [36000, 75000, 120000][w], Math.floor(r.rnd() * 40), {}); r.world.by.set(l, { s, k, asked: new Set() }); t += 1 + gap(r, g) } r.dawn = t + 130000;
    },
    consts: r => ({ BOOK: r.world.book, SIGNS: new List(r.world.signs.slice()) }),
    api: r => ({
      ask: (_v, [h, q]) => { const l = r.held(h, 'ask'), w = r.world, i = int(q, 'the sign number', 0, w.Q - 1), x = w.by.get(l); r.spend(300); if (w.cur !== l) { w.cur = l; w.talk = []; w.open = w.pages } w.open = w.open.filter((p: string[]) => p[0][i] === x.s[i]); w.talk.push({ q: i, a: x.s[i] }); x.asked.add(i); w.count[i]++; r.emit('sign', { road: l.road }); return x.s[i] },
      say: (_v, [h, k]) => { const l = r.held(h, 'say'), w = r.world, x = w.by.get(l); if (typeof k !== 'string') raise('TypeError', `say() needs the name of a sky, such as "fog", not ${typeName(k)}`); if (!w.skies.includes(k)) raise('ValueError', `there is no sky called '${k.slice(0, 20)}'. Tonight's skies are ${w.skies.join(', ')}`); r.spend(5); keep(w.hist, x.asked.size, 60);  settle(r, l, k === x.k, `you said ${k}, and it was ${x.k}`); return k === x.k },
    }),
    view: r => {
      const w = r.world, n = w.open.length, last = w.talk[w.talk.length - 1], v = w.skies.map((k: string) => n ? Math.round(100 * w.open.filter((p: string[]) => p[1] === k).length / n) : 0);
      return [
        { kind: 'cells', label: last ? `The signs asked for this sky. The last one: ${w.signs[last.q]}` : 'No sign has been asked yet', v: last ? w.talk.map((x: any) => `${x.q} ${x.a}`) : [null], mark: last ? [w.talk.length - 1] : [] },
        { kind: 'bars', label: `What it can still be. ${n} page${n === 1 ? '' : 's'} of the book fit${n === 1 ? 's' : ''} the answers, of each 100 so many say`, v, names: w.skies.slice(), max: 100, mark: v.flatMap((x: number, i: number) => x >= 90 ? [i] : []) },
        { kind: 'line', label: 'Signs you needed for each of the last skies', v: w.hist.slice(), max: w.Q },
      ];
    },
    hints: ['Watch the bars while you ask. After some signs, a few skies disappear. After others, all the bars stay the same. What did that walk buy you?',
      'Before you walk, the book can tell you how a sign splits the pages that still fit. Take one sign that cuts the pages into two equal halves, and both halves hold the same mix of skies. Take another that puts all the fog on one side. Which one do you want?',
      'Give a number to how mixed a pile of pages is: 0 when all say the same sky, high when they are evenly mixed. One good measure is the sum of -share * log2(share) over the skies. For each sign, split the pile and take the average of the two sides, weighted by their size. Ask the sign with the lowest average. And the best first sign is the same for every letter, so how often must you work it out?',
      'def plan(pages):\n    if almost all pages say the same sky:\n        return that sky\n    best = the sign whose two piles are least mixed\n    yes = [p for p in pages if p[0][best] == "y"]\n    no = ...\n    return (best, plan(yes), plan(no))\n\ntree = plan(BOOK)      # once, before the first letter\n# For each letter: walk down the tree,\n# asking one sign at each step, until you reach a sky.'],
    card: { name: 'Decision tree and information gain', plain: 'Ask first the question that removes the most doubt about the answer, then do the same again inside each pile.', work: 'Credit checks, support menus and medical checklists. Many such trees together make random forests and gradient boosting, still a first choice for data in tables. The measure of doubt is called entropy, counted in bits. A close cousin, Gini impurity, usually picks nearly the same questions. Building the tree is slow and happens once. Using it is fast.', practise: 'In plain Python: build this tree on the passenger list of the Titanic, in less than 80 lines. Then compare it with DecisionTreeClassifier from scikit-learn.', say: 'A customer number splits the training data perfectly. Why does information gain love it, and why is it useless?', twist: 'Two signs mean nothing alone, but together they decide everything: rain if exactly one of them is yes. What does your measure say about each one? Can your tree still find them?' },
    found: ['You name the sky after three signs. The old man at the door looks at the cat, then at you, and goes to take in his washing.', 'On the last page of the book somebody has crossed out fifteen signs, neatly, with a ruler. The cat is one of them. Beside it somebody has drawn the cat, quite well, as if to say sorry.'],
  },
];
