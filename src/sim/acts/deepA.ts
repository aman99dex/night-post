import { Dict, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { VILLAGES, shuffle, num, int, method, W, Flt, Host } from '../kit.ts';

const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** A bell-shaped random number around 0 with spread 1. */
const gauss = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const sum = (a: number[]) => { let s = 0; for (const x of a) s += x; return s };
const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s };
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const flts = (a: number[]) => new Tuple(a.map(x => new Flt(x)));
const drop = (r: Run, l: Letter, why: string) => { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) };

// ---- yes or no ----
/** Nights without a hurry: so many ticks after the last letter, enough for slow textbook learning loops. */
const CALM = 3e7;
const OFF = .1;
const squash = (z: number) => 1 / (1 + Math.exp(-z));
type Boat = { p: number; said: number };

/** A list of numbers from the player. what: for the error text. n: how many there must be. */
const nums = (x: Val, what: string, n = -1): number[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', x === undefined || x === null ? `${what} is missing: it is None` : `${what} must be a list of numbers, not ${typeName(x)}`); if (n >= 0 && x.a.length !== n) raise('ValueError', `${what} must have ${n} number${n === 1 ? '' : 's'}, but it has ${x.a.length}`); return x.a.map((v: Val, i: number) => { const q = num(v, `number ${i} of ${what}`); if (!(Math.abs(q) < 1e12)) raise('ValueError', `number ${i} of ${what} is far too big`); return q }) };

// ---- many small ones ----
const LIMIT = 1.5, DEEP = 12, JOBS = 40, SHAPES = 4, KINDS = 6;
type Tree = { v: number } | { f: number; c: number; l: Tree; r: Tree };
/** One regression tree: the cut that lowers the squared error most, then the same on both sides, at most `deep` cuts in a row. Signs are 0 to 10 in steps of 0.1, so counting how much lies on each step is quicker than sorting. */
const STEPS = 101, held = new Float64Array(STEPS), count = new Int32Array(STEPS);
const grow = (X: number[][], y: number[], idx: number[], deep: number): Tree => {
  const n = idx.length; let s = 0; for (const i of idx) s += y[i]; if (!deep || n < 2) return { v: s / n }; let best = 1e-9, f = -1, c = 0; const base = s * s / n;
  for (let j = 0; j < KINDS; j++) {
    held.fill(0); count.fill(0); for (const i of idx) { const b = X[i][j]; held[b] += y[i]; count[b]++ } let l = 0, k = 0, was = 0;
    for (let b = 0; k < n; b++) { if (!count[b]) continue; if (k) { const gain = l * l / k + (s - l) ** 2 / (n - k) - base; if (gain > best) { best = gain; f = j; c = (was + b) / 2 } } l += held[b]; k += count[b]; was = b }
  }
  return f < 0 ? { v: s / n } : { f, c, l: grow(X, y, idx.filter(i => X[i][f] < c), deep - 1), r: grow(X, y, idx.filter(i => X[i][f] >= c), deep - 1) };
};
const says = (t: Tree, x: number[]): number => { while (!('v' in t)) t = x[t.f] < t.c ? t.l : t.r; return t.v };
/** The signs as steps of 0.1. Each tuple is read once and then remembered. */
const known = new WeakMap<Tuple, number[]>();
const steps = (x: Val, what: string) => { const old = x instanceof Tuple && known.get(x); if (old) return old; const a = nums(x, what, KINDS).map(v => v < 0 || v > 10 ? raise('ValueError', `${what} must be between 0 and 10, not ${v}`) as number : Math.round(v * 10)); if (x instanceof Tuple) known.set(x, a); return a };
/** How many hours a repair really takes: a few signs matter, each in its own way, and the others do not. */
const trade = (r: Run) => { const f = Array.from({ length: SHAPES }, () => { const k = Math.floor(r.rnd() * 3), a = pick(r, [-1, 1]) * between(r, 1.5, 3.5), c = between(r, 3, 7); return (x: number) => k === 0 ? x > c ? a : -a : k === 1 ? a * (x - 5) / 3 : a * Math.max(-1, 1 - (x - c) ** 2 / 6) }), at = shuffle(Array.from({ length: KINDS }, (_, i) => i), r.rnd); return (x: number[]) => 20 + sum(f.map((g, j) => g(x[at[j]]))) };
const apart = (a: number[], b: number[]) => Math.sqrt(sum(a.map((x, i) => (x - b[i]) ** 2)) / a.length);
type Shop = { truth: number[]; jobs: number[][]; limit: number; alone: number[]; };

// ---- fewer numbers ----
const NEAR = .5;
type Gauge = { name: string; mid: number; swing: number; load: number[]; stuck: boolean };
const GAUGES = 'tide,wind,salt,fog,mist,swell,rain,frost,oil,smoke,draft,bell rope,cellar,roof,quay,crane,lock,sluice,mast,net,boiler,pump,lamp,glass,shutter,cable,bridge,ferry,well,clock'.split(',');

// ---- small window ----
const MARK = 8, EDGE = 12, MAKERS = ['Aldous', 'Bettany', 'Crispin', 'Dorothea'];
type Pic = { h: Host; high: number; wide: number; v: Float64Array; from: Pic | null };
/** Dark and light for the board: is a place brighter than its surroundings? */
const ink = (p: Pic) => Array.from(p.v, (x, i) => { const y = Math.floor(i / p.wide), c = i % p.wide; let s = 0, n = 0; for (let a = Math.max(0, y - 5); a <= Math.min(p.high - 1, y + 5); a++) for (let b = Math.max(0, c - 5); b <= Math.min(p.wide - 1, c + 5); b++) { s += p.v[a * p.wide + b]; n++ } return x > s / n + .12 ? 1 : 0 });
/** What the board shows: the picture in black and white, the strongest look, and the strongest answer at each place. */
type Shown = { id: number; pic: Pic; row: number; col: number; ink: number[]; map: Float64Array; best: number; y: number; x: number; size: number; wrong: boolean };
type Find = { pic: Pic; who: number; row: number; col: number };
/** The marks: a ring, two strokes that lean, a post, a shelf. All thick, and none looks like another one that was moved a little. */
const MARKS = [(x: number, y: number) => Math.abs(Math.hypot(x, y) - 2.7) < 1.25, (x: number, y: number) => Math.abs(x + y) < 2.2, (x: number, y: number) => Math.abs(x - y) < 2.2, (x: number) => Math.abs(x) < 1.7, (_x: number, y: number) => Math.abs(y) < 1.7].map(f => Array.from({ length: MARK * MARK }, (_, i) => +f(i % MARK - 3.5, Math.floor(i / MARK) - 3.5)));

export const deepA: Night[] = [
  {
    id: 'yes-or-no', place: 'river', storm: .2, words: ['Fair chance', 'Unfair or late', 'Still asking'], unit: 'bits of surprise',
    title: 'Yes or no', job: 'Say how sure you are', need: [.7, .82, .72], sizes: ['40 boats, 600 old notes', '200 boats, 800 old notes', '450 boats, 1,400 old notes'], par: 222,
    brief: ["High above the harbour of Lowmere stands a house full of mirrors. Each mirror was made to learn one thing, and each was left half taught. Sunniva Holt looks after them. \"Your first idea will be wrong,\" she says, and gives you a chair. \"Mine always is.\"",
      "Every evening the families in the harbour ask the first mirror: will our boat come home for soup, or will it stay away and sleep in another harbour? Each boat has a few signs, numbers between -2.5 and 2.5. Each sign pushes the chance up or down, always the same way. Answer with say(letter, chance), the chance that the boat stays away. If you say 0.7, then on seven of ten evenings like this one it must stay away. The great mirror on the stairs knows the fair chance. You may be 10 points of a hundred away from it.",
      "NOTES holds old evenings, and what happened. The clerk who wrote them found quiet evenings dull. He wrote down every boat that stayed away, but of the boats that came home only one in KEEP, picked blindly. At Dusk and at Midnight KEEP is 1. In the rush it is 20. Nobody is in a hurry, so read the notes as often as you like."],
    calls: [...W, ["letter.boat, letter.signs", "part of the letter", "The name of the boat, and its signs, a tuple of numbers"], ["say(letter, chance)", "10 ticks", "Your chance from 0 to 1 that the boat stays away. Returns True if it did"], ["NOTES", "1 tick a note", "Old evenings, a list of pairs (signs, away). away is True or False"], ["KEEP", "free", "Of the boats that came home, the clerk wrote down only one in this many"]],
    start: `# Each sign pushes the chance up or down. How hard? Learn it from the notes.
RATE = 0.01
push = [0.0] * len(NOTES[0][0])
base = 0.5

def chance(signs):
    return base + sum(p * s for p, s in zip(push, signs))

for _ in range(10):
    for signs, away in NOTES:
        miss = away - chance(signs)
        base = base + RATE * miss
        push = [p + RATE * miss * s for p, s in zip(push, signs)]

while is_open():
    wait()
    letter = take()
    say(letter, chance(letter.signs))
`,
    setup(r, w) {
      const D = [3, 4, 5][w], n = [40, 200, 450][w], N = [600, 800, 1400][w], K = [1, 1, 20][w], size = [.6, 3, 3][w];
      const dir = Array.from({ length: D }, () => pick(r, [-1, 1]) * between(r, .5, 1)), len = Math.sqrt(dot(dir, dir)), push = dir.map(x => x / len * size), base = [between(r, -.3, .3), between(r, -.4, .4), between(r, -2, -1.6)][w];
      const day = () => { const x = Array.from({ length: D }, () => dp(Math.max(-2.5, Math.min(2.5, gauss(r))), 1)), p = squash(base + dot(push, x)); return { x, p, away: r.rnd() < p } };
      const notes: Val[] = []; while (notes.length < N) { const d = day(); if (d.away || r.rnd() * K < 1) notes.push(new Tuple([flts(d.x), d.away])) }
      const by = new Map<Letter, ReturnType<typeof day>>(); let t = 0; const g = [4000, 4000, 4000][w];
      for (let i = 0; i < n; i++) { const d = day(), k = Math.floor(r.rnd() * 40); by.set(r.letter(t, t + CALM, k, { boat: `${VILLAGES[k]} ${1 + Math.floor(r.rnd() * 9)}`, signs: flts(d.x) }), d); t += Math.round(g * between(r, .3, 1.7)) }
      r.dawn = t + CALM; for (const l of r.L) delete l.h.at.due; r.world = { by, notes: new List(notes), K, last: [] as Boat[], step: Array.from({ length: 10 }, () => [0, 0]), bits: 0 };
    },
    consts: r => ({ NOTES: r.world.notes, KEEP: r.world.K }),
    api: r => ({
      say: (_v, [h, x]) => {
        const l = r.held(h, 'say'), w = r.world, d = w.by.get(l), q = x instanceof Flt && x.f !== x.f ? NaN : num(x, 'the chance'); r.spend(10);
        const c = Number.isFinite(q) ? Math.max(.001, Math.min(.999, q)) : .001; w.bits -= Math.log2(d.away ? c : 1 - c); keep(w.last, { p: d.p, said: Number.isFinite(q) ? q : 9 }, 60); if (Number.isFinite(q)) { const b = w.step[Math.max(0, Math.min(9, Math.floor(q * 10)))]; b[0]++; b[1] += +d.away }
        if (Math.abs(q - d.p) <= OFF) r.deliver(l, l.road); else drop(r, l, `you gave boat ${l.h.at.boat} ${Number.isFinite(q) ? Math.round(q * 100) + '%' : 'a chance that is not a number'}, and the fair chance was ${Math.round(d.p * 100)}%`); return d.away;
      },
    }),
    score: r => Math.round(r.world.bits),
    view: r => {
      const w = r.world, last = (w.last as Boat[]).slice(-60).sort((a, b) => a.p - b.p), pc = (x: number) => Math.round(100 * Math.max(-.5, Math.min(1.5, x))), step = w.step as number[][], share = step.map(([n, a]) => n ? Math.round(100 * a / n) : 0), off = step.flatMap(([n, a], i) => n > 9 && Math.abs(a / n - (i + .5) / 10) > .16 ? [i] : []), worst = (w.last as Boat[]).slice(-5).reverse();
      return [
        { kind: 'line', label: last.length ? 'The last 60 boats, safest first. Solid: the chance you said, in percent. Dashed: the fair one' : 'You have not said anything yet', v: last.map(b => pc(b.said)), v2: last.map(b => pc(b.p)), max: 100 },
        { kind: 'bars', label: 'You said 0 to 10%, 10 to 20%... So many of each 100 stayed away. Red: far from what you said', v: share, names: share.map((_, i) => String(i * 10)), max: 100, bad: off },
        { kind: 'cells', label: 'The last boats: what you said, and the fair chance', v: worst.map(b => `${b.said > 5 ? 'nan' : pc(b.said) + '%'} | ${pc(b.p)}%`), bad: worst.flatMap((b, i) => Math.abs(b.said - b.p) <= OFF ? [] : [i]) },
      ] as Panel[];
    },
    hints: ["Look at the two lines on the board. The fair chances lie flat, climb in the middle, and lie flat again. What shape do yours have? Did you really say 110 percent somewhere?",
      "Adding up the signs is a good idea, because the sum says which boats are riskier. But a sum can be any number and a chance cannot. A push that matters a lot at 50% can hardly change a chance of 98%. What could turn any sum into a chance?",
      "Squash the sum z with 1 / (1 + math.exp(-z)). At 0 it gives 0.5, far below 0 it comes near 0, far above it comes near 1. Your line for learning may stay exactly as it is. Now the rush: of 20 quiet evenings, 19 are missing in the book. So how many times too high are the odds, chance / (1 - chance), that you learn from it?",
      "import math\n\ndef chance(signs):\n    z = base + sum(p * s for p, s in zip(push, signs))\n    return ...                 # squash z\n\n# Learn with the same loop as before. Base starts at 0 now.\n# Smaller steps in the later rounds make the end quieter.\n\n# The quiet evenings are too few by KEEP times.\n# Odds that are KEEP times lower mean a z that is lower by math.log(...).\nbase = base - ...\n\n# Or: let every quiet note count KEEP times while you learn."],
    card: { name: "Logistic regression, log loss and calibration", plain: "Add up the signs, squash the sum into a chance, and move every push a little by what happened minus what you said. If the notes are not a fair picture of the world, correct the base.", work: "It is the first thing to try for a yes or no question: will this payment fail, will this customer leave. Your score tonight is called log loss, or cross-entropy: each time you pay -log2 of the chance you gave to the thing that happened, so being very sure and wrong is very expensive. Its slope is exactly your old line, miss * sign. Only the squash was new. Rare cases are often collected as the clerk did it, because reading a million quiet rows is slow. If the model fits, the pushes still come out right and only the base is wrong. Take care with \"balanced\" class weights: they help to find rare cases, but the numbers that come out are no longer chances. At work no great mirror knows the fair chance. You check with the stair of bars, which is called a calibration plot.", practise: "In plain Python: invent 2,000 boats with a rule that you know, learn it back with your loop, and print for each tenth of the chances how many really stayed away. Then throw away nine of ten quiet rows and do it again.", say: "A fraud model was trained on a table with as many frauds as honest payments. For one payment it says 40%. In real life one payment in 1,000 is a fraud. What is the real chance, and how did you get there?", twist: "One sign is above 0 for every boat that stayed away, and below 0 for every other boat. How far does its push grow if you go on learning, and what could stop it?" },
    found: ["Down in the harbour the kitchens take the soup off the fire at the right time. One boat had a chance of 3%, and it stayed away. Its family comes up the hill to complain. Sunniva gives them soup. \"Three in a hundred,\" she says. \"Today you are the three.\"", "On the back of the first mirror is a list of things it was sure about. There are six, all crossed out. Under them stands, in the same hand: \"Now it is ready to begin.\""],
  },
  {
    id: 'many-small-ones', place: 'yard', storm: .3, words: ['Guessed well', 'Too far off', 'Still asking'],
    title: 'Many small ones', job: 'Guess how long each repair takes', need: [.8, .65, .7], sizes: ['6 workshops, notes that agree', '12 workshops, notes that argue', '20 workshops, few notes, loud arguments'], par: 553480,
    brief: ["The second mirror guesses how many hours a repair will take. Each workshop in Lowmere sends its own notes about old repairs: six signs from 0 to 10, and the hours it took. For 40 new repairs it wants to know the hours.",
      "train(notes, questions) makes a judge. The judge looks for the one question that splits the notes best, such as \"is sign 3 below 4.5?\", then does the same inside both halves, up to that many questions in a row. At the end of each way it says the average of the notes that arrived there. With 12 questions, nearly every note has its own place.",
      "The notes are honest, but the same repair can take five hours or eleven. It depends on the carpenter, the weather and the lunch. The workshop is happy if your typical miss, the root of the mean squared miss, is not above letter.limit. It compares you with the hours a repair needs without good or bad luck. Nobody is in a hurry."],
    calls: [...W, ["letter.notes", "part of the letter", "Old repairs, a list of pairs (signs, hours). signs is a tuple of six numbers"], ["letter.jobs", "part of the letter", "The signs of 40 new repairs, a list of tuples"], ["letter.limit", "part of the letter", "The typical miss that is still fine, in hours"], ["train(notes, questions=1)", "1 tick a note for each question", "Make a judge from any list of pairs (signs, number). At most 12 questions"], ["judge.says(signs)", "part of a judge", "The number this judge gives for these signs"], ["answer(letter, hours)", "10 ticks", "A list of 40 numbers, in the order of letter.jobs. Returns your typical miss"]],
    start: `# One judge who may ask as much as it likes. It never forgets a note.
while is_open():
    wait()
    letter = take()
    judge = train(letter.notes, 12)
    answer(letter, [judge.says(signs) for signs in letter.jobs])
`,
    setup(r, w) {
      const n = [6, 12, 20][w], g = [6000, 30000, 30000][w], by = new Map<Letter, Shop>(); let t = 0;
      for (let i = 0; i < n; i++) {
        const f = trade(r), m = Math.round([between(r, 110, 130), between(r, 80, 110), between(r, 60, 90)][w]), noise = [.4, between(r, 3, 4), between(r, 3.5, 4.5)][w], pt = () => Array.from({ length: KINDS }, () => dp(r.rnd() * 10, 1)), tens = (x: number[]) => x.map(v => Math.round(v * 10)), notes = Array.from({ length: m }, pt), X = notes.map(tens), y = notes.map(x => dp(f(x) + noise * gauss(r), 1)), asked = Array.from({ length: JOBS }, pt), jobs = asked.map(tens), truth = asked.map(f), all = X.map((_, k) => k);
        // The fair measure: a patient row of one-question judges, each taking a tenth of what is left.
        const mean = sum(y) / m, left = y.map(v => v - mean), out = jobs.map(() => mean); for (let k = 0; k < 100; k++) { const q = grow(X, left, all, 1); X.forEach((x, j) => left[j] -= .1 * says(q, x)); jobs.forEach((x, j) => out[j] += .1 * says(q, x)) }
        const one = grow(X, y, all, DEEP), limit = dp(Math.max(LIMIT * apart(out, truth), w ? 0 : 1.15 * apart(jobs.map(x => says(one, x)), truth)), 1), k = Math.floor(r.rnd() * 40);
        by.set(r.letter(t, t + CALM, k, { shop: VILLAGES[k], limit: new Flt(limit), notes: new List(notes.map((x, j) => new Tuple([flts(x), new Flt(y[j])]))), jobs: new List(asked.map(flts)) }), { truth, jobs, limit, alone: [] }); t += Math.round(g * between(r, .5, 1.5));
      }
      for (const l of r.L) delete l.h.at.due; r.dawn = t + CALM; r.world = { by, new: [] as Tree[], made: 0, last: null, off: [] as number[] };
    },
    api: r => ({
      train: (_v, [a, q]) => {
        const deep = q === undefined ? 1 : int(q, 'questions', 1), w = r.world; if (!(a instanceof List || a instanceof Tuple)) raise('TypeError', `train() needs a list of notes, not ${typeName(a ?? null)}`); if (!a.a.length) raise('ValueError', 'train() needs at least one note'); if (a.a.length > 1000) raise('ValueError', 'train() reads at most 1,000 notes');
        const X: number[][] = [], y: number[] = []; for (const p of a.a as Val[]) { if (!(p instanceof Tuple || p instanceof List) || p.a.length !== 2) raise('TypeError', `each note must be a pair (signs, hours), not ${typeName(p)}`); X.push(steps(p.a[0], 'the signs of a note')); y.push(num(p.a[1], 'the hours of a note')) }
        r.spend(X.length * Math.min(deep, DEEP)); const t = grow(X, y, X.map((_, i) => i), Math.min(deep, DEEP)), h = new Host('judge', { questions: deep, says: method('says(signs)', (_vm, [x]) => new Flt(says(t, steps(x, 'signs')))) }); w.made++; keep(w.new, t, 400); return h;
      },
      answer: (_v, [h, a]) => {
        const l = r.held(h, 'answer'), w = r.world, s: Shop = w.by.get(l), said = nums(a, 'hours', JOBS); r.spend(10); const off = apart(said, s.truth), alone = (w.new as Tree[]).slice(-39).map(t => { const v = s.jobs.map(x => says(t, x)), m = (sum(s.truth) - sum(v)) / JOBS; return dp(apart(v.map(x => x + m), s.truth)) }); 
        const order = s.truth.map((_, i) => i).sort((i, j) => s.truth[i] - s.truth[j]); w.last = { shop: l.h.at.shop, off: dp(off), limit: s.limit, many: w.new.length, alone, said: order.map(i => dp(Math.max(-10, Math.min(60, said[i])))), truth: order.map(i => dp(s.truth[i])) }; w.new = []; keep(w.off, Math.round(Math.min(300, 100 * off / s.limit)), 40);
        if (off <= s.limit) r.deliver(l, l.road); else drop(r, l, `your guesses for ${l.h.at.shop} were ${dp(off, 1)} hours off, and ${s.limit} was allowed`); return new Flt(dp(off));
      },
    }),
    view: r => {
      const w = r.world, l = w.last; if (!l) return [{ kind: 'cells', label: `No workshop has its answer yet. Judges trained so far: ${w.made}`, v: [] }];
      return [
        { kind: 'line', label: `${l.shop}: 40 new repairs, shortest first. Dashed: the hours they need. Solid: your guess`, v: l.said, v2: l.truth },
        { kind: 'bars', label: `Hours off: each judge alone (average set right), and at the end all together${l.many > 39 ? '. The last 39' : ''}`, v: [...l.alone, l.off], limit: l.limit, mark: l.off <= l.limit ? [l.alone.length] : [], bad: l.off > l.limit ? [l.alone.length] : [] },
        { kind: 'bars', label: 'Every workshop so far: how far off, in percent of what is allowed. Red: too far', v: w.off, limit: 100, bad: w.off.flatMap((x: number, i: number) => x > 100 ? [i] : []) },
      ] as Panel[];
    },
    hints: ["Look at the two lines. The hours really needed climb calmly. Your guesses jump up and down. At Dusk the notes agreed with each other. What does a judge who never forgets a note do with one unlucky repair?",
      "One judge with fewer questions is calm, but it knows too little. Look at the bars: every judge alone is far off. Could many of them together be better than each one? Would it help to ask the same judge thirty times?",
      "There are two good ways. First: thirty big judges, each trained on its own random draw of the notes, the same note may come twice, and then the average. Their mistakes differ, so they cancel. Second: a row of small judges. Begin with the average hours. Train a judge of one question on what is still left, add a small part of its word, and work out again what is left. Why only a small part? If you take its whole word, it explains the bad luck too.",
      "# A row of small judges:\nbase = the average hours\nleft = [hours - base for each note]\nguess = [base] * len(jobs)\nfor _ in range(60):\n    judge = train(list(zip(signs, left)), 1)\n    left = [... take away STEP * judge.says(s) ...]\n    guess = [... add STEP * judge.says(s) ...]\n\n# Try STEP = 1, then 0.5, then 0.15.\n# Or a crowd of big judges:\n# import random\n# draw = [random.choice(notes) for _ in notes]"],
    card: { name: "Gradient boosting and bagging", plain: "Many weak judges can beat one strong judge, if they are not all wrong in the same way. Either let each one learn from its own draw of the notes and take the average, or let each one learn what the others before it left over.", work: "For data in tables these are still the first choice: random forests for the crowd, and XGBoost, LightGBM or CatBoost for the row. The crowd removes luck, which is called variance. The row slowly fills in what is missing, which is called bias. STEP is the learning rate. At work you hide some notes, watch the error on them, and stop adding judges when it no longer falls. That is early stopping. A random forest also lets each question choose from only some of the signs, so that its judges differ more. For squared errors, what is left over is exactly the direction in which the error falls fastest, and that is why it is called gradient boosting. Tonight the workshops knew the hours without luck. At work nobody does.", practise: "In plain Python: write train() for one question yourself, about 25 lines. Put it into your loop and compare it with GradientBoostingRegressor(max_depth=1) from scikit-learn on the same numbers.", say: "Why does the average of 100 trees not help when all of them saw the same data? Which two kinds of chance does a random forest add, and what is each one for?", twist: "One hundred judges with a step of 0.1, or a thousand with a step of 0.01? What do you win, and what do you pay when the model must answer in two milliseconds?" },
    found: ["A carpenter reads his number and nods slowly. \"Seven hours,\" he says. \"Eight with lunch.\" The mirror did not know about lunch, and it is right on average.", "Behind the mirror lie sixty small cards, each with one question on it, and each worn at one corner. Beside them lies one very thick book with an answer for everything. It has never been opened. Sunniva uses it to keep the window open."],
  },
  {
    id: 'fewer-numbers', place: 'ridge', storm: .3, words: ['Rebuilt well', 'Rebuilt badly', 'Still to send'], unit: 'hundredths of a swing off, on average',
    title: 'Fewer numbers', job: 'Say thirty things with three numbers', need: [.75, .85, .9], sizes: ['8 gauges, 1 number', '16 gauges, 2 numbers', '30 gauges, 3 numbers'], par: 38,
    brief: ["The third mirror has a twin on the other side of the bay. Every evening this one reads its gauges, and the twin wants to show the same evening. But the wire between them is old. It carries only WIRE numbers an evening.",
      "So the twins must agree on something first. With agree(middle, axes) you tell the twin once what a usual evening looks like, and in which ways evenings differ. Each axis is a list with one number for each gauge. Later you send only a few numbers. For gauge g the twin shows middle[g] + numbers[0] * axes[0][g] + numbers[1] * axes[1][g], and so on.",
      "OLD holds old evenings. The gauges seem to have thirty opinions, but behind them there are only a few things that change. Every gauge matters as much as any other, so each miss is measured in the usual swing of its own gauge. All gauges together may be half a swing off. Some gauges count in thousands and some in hundredths. From Midnight on, one gauge is stuck. It has shown the same number for years, and nobody wants to be the one who removes it."],
    calls: [...W, ["OLD", "1 tick a reading", "Old evenings, a list of tuples with one number for each gauge"], ["WIRE", "free", "How many numbers the wire carries each evening: 1, then 2, then 3"], ["letter.gauges", "part of the letter", "What the gauges show this evening, a tuple in the same order as in OLD"], ["agree(middle, axes)", "1 tick a number", "Tell the twin the middle of each gauge, and 1 to WIRE axes. Only before the first evening is sent"], ["send(letter, numbers)", "10 ticks", "Send one number for each axis. Returns how far off the twin is, in swings"]],
    start: `# On the strangest evening, the gauges moved most. Use that evening as the pattern.
count = len(OLD[0])
middle = [sum(row[g] for row in OLD) / len(OLD) for g in range(count)]

def moved(row):
    return [x - m for x, m in zip(row, middle)]

def size(row):
    return sum(x * x for x in row) ** 0.5

strange = max((moved(row) for row in OLD), key=size)
axis = [x / size(strange) for x in strange]
agree(middle, [axis])

while is_open():
    wait()
    letter = take()
    # How much of the pattern is in this evening?
    much = sum(a * x for a, x in zip(axis, moved(letter.gauges)))
    send(letter, [much])
`,
    setup(r, w) {
      const G = [8, 16, 30][w], K = w + 1, R = [80, 100, 120][w], n = [40, 100, 200][w], names = shuffle(GAUGES.slice(), r.rnd).slice(0, G), stuck = w ? Math.floor(r.rnd() * G) : -1, tens = shuffle(Array.from({ length: G }, (_, g) => w ? -2 + 5 * g / (G - 1) : 0), r.rnd);
      const gauges: Gauge[] = names.map((name, g) => { const loud = w && tens[g] > 1.9, a = Array.from({ length: K }, (_, k) => loud ? k ? .15 * gauss(r) : pick(r, [-1, 1]) : gauss(r) * [.9, 1, .9][k]), len = Math.sqrt(dot(a, a)) || 1, swing = 10 ** tens[g] * (w ? 1 : between(r, 1, 1.6)); return { name, swing, mid: swing * between(r, w ? 4 : 2, w ? 12 : 5), load: a.map(x => x / len), stuck: g === stuck } });
      const evening = () => { const z = Array.from({ length: K }, () => gauss(r)); return gauges.map(g => g.stuck ? +g.mid.toPrecision(3) : +(g.mid + g.swing * (dot(g.load, z) + .4 * gauss(r))).toPrecision(5)) };
      const by = new Map<Letter, number[]>(); let t = 0; for (let i = 0; i < n; i++) { const e = evening(); by.set(r.letter(t, t + CALM, i % 40, { gauges: flts(e) }), e); t += Math.round([1500, 6000, 12000][w] * between(r, .5, 1.5)) }
      for (const l of r.L) delete l.h.at.due; r.dawn = t + CALM; r.world = { by, sent: false, old: new List(Array.from({ length: R }, () => flts(evening()))), gauges, K, G, told: null, last: null, off: gauges.map(() => [] as number[]), sum: 0 };
    },
    consts: r => ({ OLD: r.world.old, WIRE: r.world.K }),
    api: r => ({
      agree: (_v, [m, a]) => { const w = r.world; if (w.sent) raise('RuntimeError', 'the twin already shows evenings, and the wire has no room for a new pattern. Call agree() before the first send()'); const mid = nums(m, 'middle', w.G); if (!(a instanceof List || a instanceof Tuple)) raise('TypeError', `axes must be a list of axes, not ${typeName(a ?? null)}`); if (!a.a.length || a.a.length > w.K) raise('ValueError', `the wire carries ${w.K} number${w.K > 1 ? 's' : ''} an evening, so give ${w.K > 1 ? `1 to ${w.K} axes` : 'one axis'}, not ${a.a.length}`); const axes = a.a.map((x: Val, i: number) => nums(x, `axis ${i}`, w.G)); r.spend(w.G * (axes.length + 1)); w.told = { mid, axes }; return null },
      send: (_v, [h, a]) => {
        const l = r.held(h), w = r.world; if (!w.told) raise('RuntimeError', 'the twin mirror does not know the pattern yet. Call agree(middle, axes) first'); const { mid, axes } = w.told, n = nums(a, 'numbers', axes.length), e: number[] = w.by.get(l), G: Gauge[] = w.gauges; r.spend(10);
        w.sent = true; const got = mid.map((m: number, g: number) => m + sum(n.map((x, i) => x * axes[i][g]))), off = got.map((x: number, g: number) => Math.min(9, Math.abs(x - e[g]) / G[g].swing)), all = Math.sqrt(dot(off, off) / w.G); off.forEach((x: number, g: number) => keep(w.off[g], x, 12)); w.sum += Math.min(all, 9);
        const show = (x: number, g: number) => dp(Math.max(-5, Math.min(5, (x - G[g].mid) / G[g].swing))); const order = e.map((_, g) => g).sort((a, b) => show(e[a], a) - show(e[b], b)); w.last = { real: order.map(g => show(e[g], g)), got: order.map(g => show(got[g], g)), all: dp(all), id: l.h.at.id };
        if (all <= NEAR) r.deliver(l, l.road); else { const g = off.indexOf(Math.max(...off)); drop(r, l, `evening ${l.h.at.id} was rebuilt ${dp(all)} swings off. Worst: the ${G[g].name} gauge shows ${e[g]}, and the twin says ${+got[g].toPrecision(4)}`) } return new Flt(dp(all));
      },
    }),
    score: r => Math.round(100 * r.world.sum / r.total),
    view: r => {
      const w = r.world, G: Gauge[] = w.gauges, l = w.last; if (!w.told) return [{ kind: 'bars', label: 'The gauges, and how much each one swings in its own unit. The twin mirror knows no pattern yet', v: G.map(g => g.stuck ? 0 : g.swing), names: G.map(g => g.name), mark: [G.indexOf(G.reduce((a, b) => b.swing > a.swing ? b : a))] }];
      const off = (w.off as number[][]).map(a => dp(a.length ? sum(a) / a.length : 0)), bad = off.flatMap((x, g) => x > NEAR ? [g] : []), axes = (w.told.axes as number[][]).map(a => a.map((x, g) => G[g].stuck ? 0 : x / G[g].swing)), top = axes.map(a => Math.max(1e-9, ...a.map(Math.abs))), at = (k: number, g: number) => axes[k] ? .5 + .46 * axes[k][g] / top[k] : (g + .5) / G.length;
      return [
        { kind: 'bars', label: 'How far off the twin is at each gauge lately, in swings of that gauge. Red: more than half', v: off, names: G.map(g => g.name), max: 1.5, limit: NEAR, bad },
        { kind: 'graph', label: axes.length > 1 ? 'Each dot is a gauge. Across: how much number 1 moves it. Up: number 2. Red: badly rebuilt' : 'Each dot is a gauge. Across: how much your number moves it. Red: badly rebuilt', nodes: G.map((g, i) => ({ x: at(0, i), y: 1 - at(1, i), name: g.name, s: bad.includes(i) ? 3 : 4 })), edges: [] },
        { kind: 'line', label: l ? `Evening ${l.id}: all gauges, lowest first, in swings. Dashed: real. Solid: what the twin shows` : 'Nothing sent yet', v: l ? l.got : [], v2: l ? l.real : [] },
      ] as Panel[];
    },
    hints: ["The first picture on the board shows how much each gauge swings. One swings by 1,000 and another by 0.01. When you look for the strangest evening, which gauges decide? And how many numbers do you send, when the wire could carry more?",
      "First put all gauges on the same footing: take away the middle and divide by the usual swing. What do you do with the gauge that never swings? The twin works in real units, so what must happen to an axis before you agree on it?",
      "One strange evening is half pattern and half chance. Let every evening vote. For each evening work out how much it agrees with your axis, one number, the sum of the products. Then add up all evenings, each one times its own number, and shrink the result to length 1. That is a better axis. Do it again, and after a few rounds it stops changing. For the second axis, first take the first one out of every evening, and search again in what is left.",
      "rest = all old evenings, with the middle taken away, divided by swing\naxes = []\nfor _ in range(WIRE):\n    axis = any evening from rest\n    for _ in range(8):\n        pull = [0] * count\n        for row in rest:\n            much = ...        # how much this evening agrees with the axis\n            pull = [...]      # add much * row\n        axis = pull, shrunk to length 1\n    axes.append(axis)\n    rest = [... each row without its part along the axis ...]\n\n# agree() needs each axis in real units: number g times swing[g].\n# Each evening: prepare the row in the same way, and send\n# how much it agrees with each axis."],
    card: { name: "Principal component analysis, by power iteration", plain: "Find the direction in which the data moves most, take it out, and look for the next one. A few such directions often say nearly everything. Bring all columns to the same scale first, or the one with the biggest numbers decides.", work: "It is used to shrink sensor data and word vectors, to draw data with many columns on a flat page, and to find the few causes behind many numbers. The daily moves of interest rates for thirty different lengths of time are mostly three things: all go up together, the long ones move against the short ones, and the middle bends. Your loop is called power iteration, and it also stands behind the first version of Google's page ranking. Libraries use the singular value decomposition, which gives all axes at once. What the twin still gets wrong is mostly the trembling of each single gauge. No short message can carry that.", practise: "In numpy: invent 200 rows with 3 hidden causes and 30 columns, scale them, and compare your axes with the rows of Vt from np.linalg.svd. Some may point the opposite way. Why is that no mistake?", say: "You run PCA on a table with salary in euros and age in years, and the first component explains 99.9% of everything. What happened, and what do you do?", twist: "Nobody tells you how many numbers the wire should carry. How could OLD tell you? And why must the answer not come from the same evenings that made the axes?" },
    found: ["Across the bay the twin lights up, and shows thirty gauges from three numbers. Even the stuck one is right. Sunniva is pleased about that. \"It is the only one I trust,\" she says.", "On the wall behind the gauges somebody wrote three words with chalk, one below the other: \"wind, moon, bakery\". It took them years. You needed one evening, but you had a chair."],
  },
  {
    id: 'small-window', place: 'office', storm: .35, words: ['Maker named', 'Wrong or late', 'Still to look at'],
    title: 'Small window', job: 'Find the hidden mark, wherever it is', need: [.7, .88, .8], sizes: ['10 small mirrors, 2 makers', '24 mirrors, 3 makers', '36 large mirrors, 4 makers'], par: 1052174,
    brief: ["Old mirrors have a maker's mark hidden in the glass, 8 places high and 8 wide. When the light falls right, you can see it. A merchant has sent a cart full of mirrors, and he wants to know who made each one.",
      "EXAMPLES holds small pictures for each maker. They are 12 by 12 places, and the mark is always in the middle. The merchant's mirrors are larger, and from Midnight on the mark can be anywhere. A lamp hangs near most of them, so one side is brighter than the other.",
      "You look through a lens. A lens is a list of rows with numbers in them, of any size. look(picture, row, col, lens) lays its top left corner on that place, multiplies each number with the light below it, and adds everything up. Find the maker with answer(letter, maker) before letter.due. In the rush the mirrors are large, and a new one comes about every 60,000 ticks."],
    calls: [...W, ["letter.picture", "part of the letter", "The picture of this mirror"], ["EXAMPLES", "1 tick a reading", "A dict: for each maker, a list of 12 pictures with the mark in the middle"], ["picture.high, picture.wide", "part of a picture", "How many places it has from top to bottom, and from left to right"], ["picture.light(row, col)", "part of a picture, 1 tick", "How bright one place is"], ["look(picture, row, col, lens)", "1 tick for each number in the lens", "Lay the lens on the picture. Returns the sum of number * light"], ["shrink(picture)", "1 tick a place", "A copy with half the height and half the width. Each place is the average of four"], ["answer(letter, maker)", "10 ticks", "Name the maker. Returns True if you are right"]],
    start: `# For each maker: what does the usual picture look like? Compare the whole of it.
def usual(pictures):
    first = pictures[0]
    return [[sum(p.light(row, col) for p in pictures) / len(pictures)
             for col in range(first.wide)] for row in range(first.high)]

lenses = {maker: usual(pictures) for maker, pictures in EXAMPLES.items()}

while is_open():
    wait()
    letter = take()
    picture = letter.picture
    # The mark is in the middle, as in the examples.
    row = (picture.high - 12) // 2
    col = (picture.wide - 12) // 2
    best = max(lenses, key=lambda maker: look(picture, row, col, lenses[maker]))
    answer(letter, best)
`,
    setup(r, w) {
      const K = [2, 3, 4][w], size = [EDGE, 20, 32][w], n = [10, 24, 36][w], g = [20000, 60000, 60000][w], M = (w ? shuffle(MARKS.slice(), r.rnd).slice(0, K) : shuffle(MARKS.slice(...pick(r, [[1, 3], [3, 5]])), r.rnd)) as number[][], pics = new Map<Val, Pic>();
      const pic = (high: number, wide: number, v: Float64Array, from: Pic | null = null): Pic => { const p: Pic = { h: new Host('picture', { high, wide, light: method('light(row, col)', (_vm, [a, b]) => { const y = int(a, 'the row', 0, high - 1), x = int(b, 'the column', 0, wide - 1); r.spend(1); return new Flt(dp(v[y * wide + x], 3)) }) }), high, wide, v, from }; pics.set(p.h, p); return p };
      const paint = (who: number, size: number, row: number, col: number, lit: number, noise: number) => {
        const base = between(r, .2, .5), a = between(r, 0, 6.28), lamp = [r.rnd() * size, r.rnd() * size], v = new Float64Array(size * size);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const inside = y >= row && y < row + MARK && x >= col && x < col + MARK, ink = inside ? M[who][(y - row) * MARK + x - col] : 0; v[y * size + x] = Math.max(0, base + lit * (Math.cos(a) * (x / size - .5) + Math.sin(a) * (y / size - .5)) + lit * 1.5 * Math.exp(-((y - lamp[0]) ** 2 + (x - lamp[1]) ** 2) / (size * size / 5)) + .5 * ink + noise * gauss(r)) } return pic(size, size, v);
      };
      const ex = new Dict(); for (let k = 0; k < K; k++) ex.m.set(MAKERS[k], [MAKERS[k], new List(Array.from({ length: 12 }, () => paint(k, EDGE, 2, 2, .1, .1).h))]);
      const by = new Map<Letter, Find>(); let t = 0;
      for (let i = 0; i < n; i++) { const who = Math.floor(r.rnd() * K), row = w ? Math.floor(r.rnd() * (size - MARK + 1)) : 2, col = w ? Math.floor(r.rnd() * (size - MARK + 1)) : 2, p = paint(who, size, row, col, [.1, .4, .33][w], [.1, .18, .2][w]); by.set(r.letter(t, t + 200000, i % 40, { picture: p.h }), { pic: p, who, row, col }); t += Math.round(g * between(r, .7, 1.3)) }
      r.dawn = t + 400000; r.world = { by, pics, pic, ex, K, lens: [], cur: null, home: new Map([...by].map(([l, f]) => [f.pic, l])) };
    },
    consts: r => ({ EXAMPLES: r.world.ex }),
    api: r => {
      const pic = (h: Val, f: string): Pic => r.world.pics.get(h) ?? raise('TypeError', h instanceof Host && h.kind === 'letter' ? `${f}() needs a picture. Write letter.picture` : `${f}() needs a picture, not ${typeName(h ?? null)}`);
      return {
        look: (_v, [h, a, b, z]) => {
          const p = pic(h, 'look'); if (!(z instanceof List || z instanceof Tuple) || !z.a.length) raise('TypeError', `a lens is a list of rows, each a list of numbers${z instanceof List || z instanceof Tuple ? '. This one is empty' : `, not ${typeName(z ?? null)}`}`); const rows = z.a.map((x: Val, i: number) => nums(x, `row ${i} of the lens`)), high = rows.length, wide = rows[0].length;
          if (!wide || rows.some((x: number[]) => x.length !== wide)) raise('ValueError', 'every row of a lens must have the same length'); if (high > p.high || wide > p.wide) raise('ValueError', `this lens is ${high} by ${wide}, larger than the picture`); const y = int(a, 'the row', 0, p.high - high), x = int(b, 'the column', 0, p.wide - wide);
          r.spend(high * wide); let s = 0; for (let i = 0; i < high; i++) for (let j = 0; j < wide; j++) s += rows[i][j] * p.v[(y + i) * p.wide + x + j];
          const w = r.world; w.lens = rows; let top = p, scale = 1; while (top.from) { top = top.from; scale *= 2 } const l = w.home.get(top); if (!l) return new Flt(s);
          if (w.cur?.id !== l.h.at.id) { const f: Find = w.by.get(l); w.cur = { id: l.h.at.id, pic: top, row: f.row, col: f.col, ink: ink(top), map: new Float64Array(top.high * top.wide).fill(-Infinity), best: -Infinity, y: 0, x: 0, size: 0, wrong: false } }
          const c: Shown = w.cur, q = s / (high * wide), cy = Math.floor((y + high / 2) * scale), cx = Math.floor((x + wide / 2) * scale); for (let i = 0; i < scale; i++) for (let j = 0; j < scale; j++) { const at = (cy + i) * top.wide + cx + j; if (cy + i < top.high && cx + j < top.wide && q > c.map[at]) c.map[at] = q } if (q > c.best) { c.best = q; c.y = y * scale; c.x = x * scale; c.size = high * scale } return new Flt(s);
        },
        shrink: (_v, [h]) => { const p = pic(h, 'shrink'), high = p.high >> 1, wide = p.wide >> 1; if (!high || !wide) raise('ValueError', 'this picture is too small to shrink'); r.spend(p.high * p.wide); const v = new Float64Array(high * wide); for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) { const i = 2 * y * p.wide + 2 * x; v[y * wide + x] = (p.v[i] + p.v[i + 1] + p.v[i + p.wide] + p.v[i + p.wide + 1]) / 4 } return r.world.pic(high, wide, v, p).h },
        answer: (_v, [h, m]) => { const l = r.held(h, 'answer'), w = r.world, f: Find = w.by.get(l); if (typeof m !== 'string') raise('TypeError', `answer() needs the name of a maker, such as "${MAKERS[0]}", not ${typeName(m ?? null)}`); const k = MAKERS.indexOf(m); if (k < 0 || k >= w.K) raise('ValueError', `there is no maker called '${m.slice(0, 20)}'. Tonight's makers are ${MAKERS.slice(0, w.K).join(', ')}`); r.spend(10); if (w.cur?.id === l.h.at.id) w.cur.wrong = k !== f.who; if (k === f.who) r.deliver(l, l.road); else drop(r, l, `mirror ${l.h.at.id} was made by ${MAKERS[f.who]}, not by ${m}. The mark is at row ${f.row}, column ${f.col}`); return k === f.who },
      };
    },
    view: r => {
      const w = r.world, c: Shown | null = w.cur; if (!c) return [{ kind: 'cells', label: 'You have not looked into a mirror yet', v: [] }];
      const { high, wide } = c.pic, v = c.ink.slice(), frame = (y: number, x: number, h: number, k: number) => { for (let i = 0; i < h; i++) for (const [a, b] of [[y, x + i], [y + h - 1, x + i], [y + i, x], [y + i, x + h - 1]]) if (a < high && b < wide) v[a * wide + b] = k }; frame(c.row, c.col, MARK, 4); if (c.best > -Infinity) frame(c.y, c.x, c.size, c.wrong ? 3 : 2);
      const line = c.best > 0 ? .8 * c.best : c.best, lens = w.lens as number[][], few = lens.length > 34 || lens[0]?.length > 34;
      return [
        { kind: 'grid', label: `Mirror ${c.id}. Blue: the mark. ${c.wrong ? 'Red: your strongest look, and you named the wrong maker' : 'Yellow: your strongest look. It covers the blue when it is right'}`, w: wide, v },
        { kind: 'grid', label: 'What your lenses said at each place. Grey: a weak answer. Yellow: almost the strongest', w: wide, v: Array.from(c.map, x => x === -Infinity ? 0 : x >= line ? 2 : 1) },
        ...few ? [] : [{ kind: 'grid', label: 'The last lens. Grey: light here counts for the mark. Red: it counts against', w: lens[0].length, v: lens.flat().map(x => x > 1e-9 ? 1 : x < -1e-9 ? 3 : 0) }],
      ] as Panel[];
    },
    hints: ["Compare the two frames on the board. Where do you look, and where is the mark? At Dusk the two were always the same place.",
      "The mark looks the same wherever it is. So one small lens for each maker is enough: cut the 8 by 8 mark out of the middle of the examples, lay it on every place, and keep the strongest answer. Then look at the second picture. Did your strongest answer find the mark, or the lamp?",
      "A lens with only positive numbers likes every bright place. Take the average away from the lens, so that its numbers add up to 0. Then even light gives 0, and only the shape counts. Now the rush: 625 places, 64 numbers and 4 makers make 160,000 ticks for one mirror. On a shrunk copy the lens can be shrunk too. How many places are left, and how many numbers? It is less sharp, so do not trust it for the answer. Trust it for where to look again.",
      "def ground(pictures, first, size):\n    lens = the average of the pictures, rows and columns first to first + size\n    usual = the average of all its numbers\n    return ...                      # every number minus usual\n\nsharp = ground(pictures, 2, 8)          # one for each maker\nrough = ground([shrink(p) for p in pictures], 1, 4)\n\n# For each letter:\n#   small = shrink(picture)\n#   for each maker: lay rough on every place of small,\n#       and keep the 5 best places of this maker\n#   for each of those: row * 2, col * 2, and the places right next to it.\n#       Lay sharp there. The strongest answer names the maker."],
    card: { name: "Convolution, shared weights, stride and pooling", plain: "Slide one small set of numbers over the whole picture and keep the strongest answer. It finds the mark anywhere, because the same numbers are used at every place.", work: "Networks that read pictures are built from such lenses, many in each layer. Theirs are not cut out of examples but learned with gradient descent, like every other weight. Using the same few numbers everywhere is called sharing weights: a layer for the whole picture would need its own numbers for each corner, and would have to learn the mark again in each of them. Moving the lens by more than one place is called stride. Taking the strongest answer is max pooling, and your shrink() is average pooling. Both make later layers cheaper and lose some sharpness. Your lens whose numbers add up to 0 is an old tool too, called a matched filter, used in radar and in factories. Libraries call the operation convolution, but like you they do not turn the lens around first, as the mathematicians do.", practise: "LeetCode 661 Image Smoother and 2428 Maximum Sum of an Hourglass are small windows that slide. Then, in numpy, slide [[-1, 0, 1]] over a photo in grey and look at what is left.", say: "A picture has 32 by 32 places. One layer has 16 lenses of 3 by 3. Another connects every place with every one of the same number of outputs. How many weights does each layer have, and what else does the first one win?", twist: "The next cart has marks that are twice as big, and some that are turned by a quarter. Which of the two can you find with shrink() alone, and what do you need for the other?" },
    found: ["The merchant writes a name under each mirror. One is worth more than his cart, and it is the one he used to shave. He sits down for a moment.", "In the corner of the smallest mirror you find a mark that is in no example. It is a chair, very small and quite well made. Sunniva looks away. \"Everybody has a first idea,\" she says."],
  },
];
