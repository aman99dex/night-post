import { Dict, List, PSet, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { shuffle, py, js, num, int, Flt, Host } from '../kit.ts';

const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const sign = (r: Run) => r.rnd() < .5 ? -1 : 1;
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const row = (a: number[]) => new Tuple(a.map(x => new Flt(x)));
/** A list or tuple of n numbers from the player, or a clear error. */
const nums = (x: Val, what: string, n: number): number[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${what} must be a list of ${n} numbers, not ${typeName(x ?? null)}`); if (x.a.length !== n) raise('ValueError', `${what} must have ${n} numbers, but it has ${x.a.length}`); return x.a.map((v: Val, i: number) => typeof v === 'boolean' ? +v : num(v ?? null, `number ${i} in ${what}`)) };
/** Finds the hidden record behind an object the player holds, or explains what was expected. */
const real = (r: Run, h: Val, f: string, what: string): any => r.world.real.get(h) ?? raise('TypeError', `${f}() needs ${what}, not ${typeName(h ?? null)}`);

// ---- downhill, faster ----
/** Two screws that work on one part of the mirror. The valley is turned by a, steep across (hi) and flat along (lo). */
type Part = { cos: number; sin: number; hi: number; lo: number; x: number; y: number };
type Mirror = { h: Host; id: number; parts: Part[]; at: number[]; path: number[][]; blurs: number[]; carts: Set<number>; seen: number; looks: number; blur: number; s: number };
const HAIR = .02, SHARP = 8, WIDE = 40, HIGH = 24;
/** How far a point is from the best place of a part, in hairs: the square root of twice the loss, in units of the steep side. */
const blurOf = (p: Part, x: number, y: number) => { const u = (x - p.x) * p.cos + (y - p.y) * p.sin, v = (y - p.y) * p.cos - (x - p.x) * p.sin; return Math.sqrt(u * u + v * v * p.lo / p.hi) / HAIR };
const worst = (m: Mirror, at = m.at) => m.parts.reduce((b, p, i) => { const x = blurOf(p, at[2 * i], at[2 * i + 1]); return x > b[0] ? [x, i] : b }, [-1, 0]);

// ---- is it better ----
/** gain: what each version truly adds, 0 for the old one. best: the version that is truly better, or 0. */
type Trial = { h: Host; id: number; k: number; gain: number[]; best: number; matters: number; mean: number; sd: number; tie: number; own: number; shown: number[]; sum: number[]; before: number[]; said: number | null; s: number; trail: number[][][] };
const MOST = 3000;
/** What an idea seems to bring: the plain difference of what people spend now. */
const seen = (t: Trial, i: number) => t.shown[i] && t.shown[0] ? t.sum[i] / t.shown[i] - t.sum[0] / t.shown[0] : 0;

// ---- you may like ----
/** taste: how much of each hidden taste a book or a reader has. Nobody in the story knows these numbers. */
type Book = { h: Host; id: number; taste: number[]; main: number; at: number; shows: number; loans: number };
type Reader = { h: Host; id: number; taste: number[]; main: number; likes: boolean[]; had: Set<number>; seen: Map<number, number> };
const SHELVES = ['ships', 'cooking', 'songs', 'gardens', 'crimes'], OFFER = 2, INK = 12;
/** Matrix factorisation by alternating least squares: rows P and Q so that the sum of w * (x - P[a] . Q[b]) ** 2 plus the sum of all squares is small. Fixes one side, solves the other exactly, and changes sides. */
const factor = (r: Run, a: Int32Array, b: Int32Array, X: Float64Array, W: Float64Array, na: number, nb: number, K: number) => {
  const at = [a, b], V = [new Float64Array(na * K), Float64Array.from({ length: nb * K }, () => .4 + .4 * bell(r))];
  for (let t = 0; t < 10; t++) {
    const s = t % 2, me = V[s], to = V[1 - s], N = [na, nb][s], A = new Float64Array(N * K * K), Y = new Float64Array(N * K);
    for (let q = 0; q < X.length; q++) { const o = at[1 - s][q] * K, m = at[s][q]; for (let i = 0; i < K; i++) { const v = to[o + i] * W[q]; Y[m * K + i] += X[q] * v; for (let j = 0; j <= i; j++) A[(m * K + i) * K + j] += v * to[o + j] } }
    for (let m = 0; m < N; m++) { // Cholesky
      const L = (i: number, j: number) => (m * K + i) * K + j, y = m * K;
      for (let i = 0; i < K; i++) for (let j = 0; j <= i; j++) { let z = A[L(i, j)] + (i === j ? 1 : 0); for (let k = 0; k < j; k++) z -= A[L(i, k)] * A[L(j, k)]; A[L(i, j)] = i === j ? Math.sqrt(Math.max(z, 1e-9)) : z / A[L(j, j)] }
      for (let i = 0; i < K; i++) { let z = Y[y + i]; for (let k = 0; k < i; k++) z -= A[L(i, k)] * Y[y + k]; Y[y + i] = z / A[L(i, i)] } for (let i = K - 1; i >= 0; i--) { let z = Y[y + i]; for (let k = i + 1; k < K; k++) z -= A[L(k, i)] * me[y + k]; me[y + i] = z / A[L(i, i)] }
    }
  } return V;
};

// ---- the mirror room ----
/** pages[field]: what the harbour book says, as [day, value], oldest first. danger: would it touch the sand without a pilot. s: 0 open, 3 wrong or late, 4 right. */
type Ship = { h: Host; id: number; day: number; pages: [number, number][][]; danger: boolean; pilot: boolean | null; s: number };
const GAUGES = ['draught', 'cargo', 'wind', 'swell', 'crew', 'repairs'], NORMAL = [[42, 8], [300, 60], [28, 7], [160, 35], [30, 6], [6, 2]], LAG = 5, GAP = 3000;
/** Logistic regression by Newton steps, on standardised numbers, with a small penalty. Weights and base come back in the units of the rows. */
const logistic = (X: number[][], y: number[]) => {
  const n = X.length, d = X[0].length, mean = X[0].map((_, i) => X.reduce((s, x) => s + x[i], 0) / n), sd = mean.map((m, i) => Math.sqrt(X.reduce((s, x) => s + (x[i] - m) ** 2, 0) / n) || 1), Z = X.map(x => [...x.map((v, i) => (v - mean[i]) / sd[i]), 1]), w = Array(d + 1).fill(0);
  for (let t = 0; t < 12; t++) {
    const A = w.map((_, i) => w.map((_, j) => i === j ? (i < d ? .5 : .01) : 0)), g = w.map((v, i) => -(i < d ? .5 : .01) * v); Z.forEach((z, k) => { let s = 0; for (let i = 0; i <= d; i++) s += z[i] * w[i]; const p = 1 / (1 + Math.exp(-s)), q = Math.max(1e-4, p * (1 - p)); for (let i = 0; i <= d; i++) { g[i] += (y[k] - p) * z[i]; for (let j = 0; j <= d; j++) A[i][j] += q * z[i] * z[j] } });
    for (let i = 0; i <= d; i++) for (let k = i + 1; k <= d; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j <= d; j++) A[k][j] -= f * A[i][j]; g[k] -= f * g[i] } for (let i = d; i >= 0; i--) { for (let j = i + 1; j <= d; j++) g[i] -= A[i][j] * g[j]; g[i] /= A[i][i] } const step = Math.min(1, 4 / Math.max(1e-9, ...g.map(Math.abs))); g.forEach((v, i) => w[i] += v * step);
  } const out = w.slice(0, d).map((v, i) => v / sd[i]); return [...out, w[d] - out.reduce((s, v, i) => s + v * mean[i], 0)];
};

export const deepB: Night[] = [
  {
    id: 'downhill-faster', place: 'ridge', storm: .35, words: ['Sharp', 'Still blurred', 'Still to hang'],
    title: 'Thrown from side to side', job: 'Turn the screws until every mirror is sharp', need: [.8, .8, .8], sizes: ['6 mirrors, 2 screws each', '16 mirrors, 4 screws each', '30 mirrors, 4 screws, carts in the street'], par: 110,
    brief: ['A mirror in this house is never wrong about you. It is only blurred. On its back are screws, and when they stand right, the glass shows what is in front of it. Nobody can see the right place from the back. All you get is a needle beside each screw.', 'look(mirror) reads the needles. Each one gives a slope: how fast the error grows when this screw is turned up a little. turn(mirror, turns) turns all the screws at once. A mirror starts between 120 and 260 hairs blurred. When your looks are used up, or before that, hang it on the wall. It counts if at most 8 hairs are left.', 'The scales behind the needles were painted by different hands, at different times. The needles tremble. And one screw often undoes a little of what the other did. "My first idea was to turn harder," says Sunniva. "I have distrusted it since."'], calls: [['is_open()', 'free', 'True while mirrors are left'], ['next_mirror()', '1 tick', 'The next mirror. It has .screws (where they stand, from -10 to 10 turns) and .looks (how often you may still look)'], ['look(mirror)', '5 ticks, 1 look', 'One slope for each screw: how fast the error grows when that screw is turned up'], ['turn(mirror, turns)', '2 ticks', 'Turn every screw: a list with one number for each. Below zero turns it back'], ['hang(mirror)', '10 ticks', 'Finished with this mirror. Gives back how blurred it is, in hairs. 8 or less is sharp']],
    start: `# Always turn the screws downhill.
while is_open():
    mirror = next_mirror()
    while mirror.looks > 0:
        slopes = look(mirror)
        turn(mirror, [-0.1 * s for s in slopes])
    hang(mirror)
`,
    setup(r, w) {
      const N = [6, 16, 30][w], P = [1, 2, 2][w], looks = [100, 180, 280][w], real = new Map<Val, Mirror>();
      const list = Array.from({ length: N }, (_, i): Mirror => {
        const parts = Array.from({ length: P }, (): Part => { const a = between(r, .35, 1.2) * sign(r), hi = w ? 10 ** between(r, -[0, 2, 3][w], [0, 2, 3][w]) : between(r, 2, 5); return { cos: Math.cos(a), sin: Math.sin(a), hi, lo: hi / between(r, [3, 12, 48][w], [5, 20, 70][w]), x: between(r, -4, 4), y: between(r, -4, 4) } });
        const at = parts.flatMap(p => { const u = between(r, 2.5, 5) * sign(r), v = between(r, 2.5, 5) * sign(r); return [p.x + u * p.cos - v * p.sin, p.y + u * p.sin + v * p.cos].map(x => Math.max(-10, Math.min(10, x))) });
        const carts = new Set<number>(); if (w > 1) while (carts.size < 1 + i % 2) carts.add(Math.floor(between(r, 20, looks * .8)));
        const m: Mirror = { h: new Host('mirror', { id: i + 1, screws: row(at), looks }), id: i + 1, parts, at, path: [at.slice()], blurs: [], carts, seen: 0, looks, blur: 0, s: 0 }; m.blurs.push(worst(m)[0]); real.set(m.h, m); return m;
      });
      r.total = N; r.dawn = N * looks * 4000 + 1e5; r.world = { real, list, i: -1, noise: [0, .05, .1][w], looks };
    },
    api: r => {
      const w = () => r.world, held = (h: Val, f: string): Mirror => { const m: Mirror = real(r, h, f, 'a mirror from next_mirror()'); if (m.s) raise('ValueError', `mirror ${m.id} already hangs on the wall`); return m };
      return {
        next_mirror: () => { r.spend(1); const m: Mirror | undefined = w().list[w().i]; if (m && !m.s) raise('RuntimeError', `mirror ${m.id} is still on the table. Call hang(mirror) first`); if (w().i + 1 >= w().list.length) return null; r.emit('arrive', { id: w().i + 2 }); return w().list[++w().i].h },
        look: (_v, [h]) => { const m = held(h, 'look'); if (m.looks <= 0) raise('RuntimeError', `you may not look into mirror ${m.id} again. Hang it now`); r.spend(5); const cart = m.carts.has(m.seen++) ? 2000 : 0; if (cart) r.emit('strike'); m.h.at.looks = --m.looks; return row(m.parts.flatMap((p, i) => { const x = m.at[2 * i] - p.x, y = m.at[2 * i + 1] - p.y, u = p.hi * (x * p.cos + y * p.sin), v = p.lo * (y * p.cos - x * p.sin); return [u * p.cos - v * p.sin, u * p.sin + v * p.cos].map(s => s + p.hi * bell(r) * (w().noise + cart)) })) },
        turn: (_v, [h, t]) => { const m = held(h, 'turn'), by = nums(t, 'the turns', m.at.length); r.spend(2); m.at = m.at.map((x, i) => Math.max(-10, Math.min(10, x + by[i]))); m.h.at.screws = row(m.at); m.path.push(m.at.slice()); m.blurs.push(worst(m)[0]); return null },
        hang: (_v, [h]) => { const m = held(h, 'hang'); r.spend(10); const [b, i] = worst(m); m.blur = b; m.s = b <= SHARP ? 4 : 3; const road = m.id % 40; if (m.s === 4) { r.good++; r.emit('send', { road, late: false }) } else { r.lost++; let k = 0; for (let j = 12; j < m.blurs.length; j++) if (m.blurs[j] - m.blurs[j - 1] > m.blurs[k] - (m.blurs[k - 1] ?? 1e9)) k = j; const jump = k && m.blurs[k] - m.blurs[k - 1] > 25 ? `. Turn ${k} threw it from ${Math.round(m.blurs[k - 1])} to ${Math.round(m.blurs[k])}` : [...m.carts].some(c => c < m.seen) ? `. At look ${Math.min(...m.carts) + 1} the needles went mad for a moment` : ''; r.blame(`mirror ${m.id} hangs with ${Math.round(b)} hairs of blur, worst at screws ${2 * i} and ${2 * i + 1}${jump}`); r.emit('lost', { road }) } return new Flt(dp(b, 1)) },
      };
    },
    score: r => r.world.list.reduce((s: number, m: Mirror) => s + Math.round(m.s ? m.blur : 200), 0), unit: 'hairs of blur left',
    view: r => {
      const w = r.world, m: Mirror = w.list[Math.max(0, w.i)], [b, k] = worst(m), p = m.parts[k], v: number[] = Array(WIDE * HIGH), cell = (x: number, y: number) => Math.min(HIGH - 1, Math.floor((10 - y) / 20 * HIGH)) * WIDE + Math.min(WIDE - 1, Math.floor((x + 10) / 20 * WIDE));
      for (let i = 0; i < v.length; i++) { const d = blurOf(p, ((i % WIDE) + .5) / WIDE * 20 - 10, 10 - (Math.floor(i / WIDE) + .5) / HIGH * 20); v[i] = d <= SHARP * 2 ? 4 : d < 55 ? 1 : 0 }
      const n = m.path.length, at = (j: number) => cell(m.path[j][2 * k], m.path[j][2 * k + 1]); for (let j = Math.max(0, n - 50); j < n; j++) { const d = blurOf(p, m.path[j][2 * k], m.path[j][2 * k + 1]), old = j ? blurOf(p, m.path[j - 1][2 * k], m.path[j - 1][2 * k + 1]) : d; v[at(j)] = j === n - 1 ? 2 : d > old + 25 ? 3 : v[at(j)] === 3 ? 3 : 2 }
      const done = w.list.filter((x: Mirror) => x.s), last = done.slice(-30) as Mirror[];
      return [
        { kind: 'grid', label: `Mirror ${m.id}, screws ${2 * k} and ${2 * k + 1}. Filled: the valley. Green: sharp. Bright: your way. Red: uphill`, w: WIDE, v },
        { kind: 'line', label: `Blur after each turn, in hairs. Now ${Math.round(b)}. Under the line it is sharp`, v: m.blurs.slice(-80).map(x => Math.min(400, Math.round(x))), limit: SHARP },
        { kind: 'bars', label: 'Mirrors on the wall: hairs of blur left, 40 or more is a full bar. Red: not sharp', v: last.map(x => Math.min(40, dp(x.blur, 1))), max: 40, limit: SHARP, bad: last.flatMap((x, i) => x.s === 3 ? [i] : []) },
      ];
    },
    hints: ['Watch the first panel. On one mirror your point jumps from one wall of the valley to the other and hardly moves along it. On another it does not move at all. On a third it flies against the stop. It is the same rule each time: 0.1 times the slope.', 'Print the slopes of three mirrors. Some are near 0.001 and some near 1,000. Is a slope of 1,000 a longer way to go, or only another scale? And in the narrow valley: the slope across changes its sign at every turn, the slope along the valley never does. What is left when you average the last ten slopes?', 'Keep two running averages for each screw. The average slope: what points to and fro cancels out, what always points the same way stays. And the average size of the slope: divide by it, and every scale is the same. Then a first step of half a turn to one turn suits every screw. If the end is restless, let the steps shrink to nothing. In the rush, look at the red turns: one mad look when a cart goes by, and your averages remember it for a very long time.', 'mean = [0.0] * n\nsize = [0.0] * n\nfor t in range(1, looks + 1):\n    slopes = look(mirror)\n    if ...:          # many times longer than any look before\n        continue\n    for i, s in enumerate(slopes):\n        mean[i] = 0.9 * mean[i] + 0.1 * s\n        size[i] = 0.999 * size[i] + 0.001 * s * s\n    # both start at 0, so early on they are too small:\n    #   divide by (1 - 0.9 ** t) and by (1 - 0.999 ** t)\n    # turn = - rate * mean / sqrt(size)\n    # rate: big at the start, near 0 at the last look'],
    card: { name: 'Momentum, Adam, learning rate schedules and gradient clipping', plain: 'Momentum averages the last slopes, so the zigzag across a narrow valley cancels and the way along it adds up. Adam also divides each slope by its usual size, so every weight gets steps that fit it. A schedule makes the steps small at the end, because noise keeps a fixed step bouncing. Clipping stops one mad slope from throwing everything away.', work: 'Almost every neural network is trained like this: AdamW, a warm-up, a cosine schedule, and clip_grad_norm_. In a valley that is k times steeper across than along, plain descent needs about k steps, with the best momentum about the square root of k. Adam looks at each weight alone, so a valley that lies diagonally between two weights stays narrow for it. The game measures each part of the mirror in its own scale. In a real network all parts share one loss, and a part with tiny slopes may also matter little.', practise: 'In numpy, minimise x * x + 50 * y * y from (5, 5) three ways: plain, with momentum 0.9, and with Adam. Draw the three paths. Then turn the valley by 45 degrees and draw them again', say: 'Your training loss fell nicely, then jumped at step 8,000 and never came back. Which three things do you look at first, and why can Adam need so long to recover from one huge gradient?', twist: 'After a mad look, Adam divides by a huge remembered size, and its steps are tiny for hundreds of looks. Clipping before the averages prevents it. What happens if you clip after them? And which would you trust more in the last tenth of the training: the final screws, or the average of the last fifty places?' },
    found: ['The last mirror clears. It shows the wall behind you, the open door, and a coat on the hook that you had not noticed.', 'On the backs of the mirrors the scales are signed. One hand painted hairs, one painted miles, and one only wrote "a lot". Sunniva has kept that one. "The only honest one," she says.'],
  },
  {
    id: 'is-it-better', place: 'office', storm: .3, words: ['Decided right', 'Decided wrong', 'Still open'],
    title: 'Is it better', job: 'Find the ideas that truly help, with few people', need: [.7, .85, .9], sizes: ['10 shops, 1 idea each', '30 shops, up to 3 ideas each', '60 shops, 4 to 12 ideas each'], par: 56576,
    brief: ['Everybody in Lowmere had an idea. The baker wanted a blue lamp in the window, the chandler wanted a bell on the door. Sunniva has a mirror that shows a street with an idea in place, as if it were already done. You can send people through that street and count what they spend.', 'For each shop, find the idea that is truly better than the old shop, and answer 0 if there is none. At most one idea of a shop is better, and then it brings at least shop.matters coins more for each person, on average. Most ideas change nothing. Some do harm. People differ a lot from each other, whatever hangs in the window.', 'ask(shop, idea, people) always sends new people. It tells what each of them spent last month, before any idea, and what they spend now. The night has a limit: PEOPLE. "The mirror shows you what you want to see," says Sunniva. "It only needs you to look often enough."'], calls: [['is_open()', 'free', 'True while shops are waiting'], ['next_shop()', '1 tick', 'The next shop. It has .ideas (how many new ideas it wants to try) and .matters (the smallest gain in coins that is worth a change)'], ['ask(shop, idea, people)', '1 tick a person', 'So many new people visit the shop with this idea in place, at most 3,000 for one idea. 0 means the shop as it always was. Gives a list with one pair for each person: (coins spent last month, coins spent now)'], ['decide(shop, idea)', '10 ticks', 'Which idea is truly better than the old shop. 0 means none of them'], ['PEOPLE', 'free', 'How many people you may ask in the whole night']],
    start: `# Asks 10 people for each idea, again and again, and stops as soon as the gain
# is more than twice as big as luck usually makes it.
import math

def middle(coins):
    return sum(coins) / len(coins)

def luck(a, b):
    ma, mb = middle(a), middle(b)
    va = sum((x - ma) ** 2 for x in a) / len(a)
    vb = sum((x - mb) ** 2 for x in b) / len(b)
    return math.sqrt(va / len(a) + vb / len(b))

while is_open():
    shop = next_shop()
    spent = [[] for _ in range(shop.ideas + 1)]
    choice = 0
    for visit in range(40):
        for idea in range(shop.ideas + 1):
            spent[idea] += [now for before, now in ask(shop, idea, 10)]
        best = max(range(1, shop.ideas + 1), key=lambda i: middle(spent[i]))
        gain = middle(spent[best]) - middle(spent[0])
        if gain > 2 * luck(spent[best], spent[0]):
            choice = best
            break
    decide(shop, choice)
`,
    setup(r, w) {
      const N = [10, 30, 60][w], real = new Map<Val, Trial>(); let need = 0;
      const better = shuffle(Array.from({ length: N }, (_, i) => i < N * [.4, .35, .25][w]), r.rnd);
      const list = Array.from({ length: N }, (_, i): Trial => {
        const k = w === 0 ? 1 : [1, 1, 4][w] + Math.floor(r.rnd() * [1, 3, 9][w]), mean = between(r, 20, 80), sd = mean * between(r, .2, .3), hard = w ? between(r, [0, 1.2, 2][w], [0, 3, 5][w]) : between(r, .7, 1), matters = Math.max(.5, dp(sd / hard, 1)), tie = between(r, .75, 1.05), own = sd * between(r, .4, .55), best = better[i] ? 1 + Math.floor(r.rnd() * k) : 0;
        const gain = Array.from({ length: k + 1 }, (_, v) => !v ? 0 : v === best ? matters * between(r, 1, 1.5) : r.rnd() < .25 ? -matters * between(r, .3, 1) : 0); const spread = Math.sqrt((tie * sd) ** 2 + own ** 2); need += (k + 1) * (w > 1 ? 42 * (own / matters) ** 2 + 20 : w ? 60 * (spread / matters) ** 2 + 20 : 400);
        const t: Trial = { h: new Host('shop', { id: i + 1, ideas: k, matters: new Flt(matters) }), id: i + 1, k, gain, best, matters, mean, sd, tie, own, shown: gain.map(() => 0), sum: gain.map(() => 0), before: gain.map(() => 0), said: null, s: 0, trail: [] }; real.set(t.h, t); return t;
      });
      r.total = N; r.world = { real, list, i: -1, used: 0, yes: [], people: Math.ceil(need / 100) * 100 }; r.dawn = 4e6;
    },
    consts: r => ({ PEOPLE: r.world.people }),
    api: r => {
      const w = () => r.world, held = (h: Val, f: string): Trial => { const t: Trial = real(r, h, f, 'a shop from next_shop()'); if (t.s) raise('ValueError', `shop ${t.id} was already decided`); return t };
      return {
        next_shop: () => { r.spend(1); const t: Trial | undefined = w().list[w().i]; if (t && !t.s) raise('RuntimeError', `shop ${t.id} still waits for an answer. Call decide(shop, idea) first`); if (w().i + 1 >= w().list.length) return null; r.emit('arrive', { id: w().i + 2 }); return w().list[++w().i].h },
        ask: (_v, [h, v, n]) => {
          const t = held(h, 'ask'), i = int(v ?? null, 'the idea', 0, t.k), want = int(n ?? null, 'the number of people', 0), m = Math.min(want, MOST - t.shown[i]), out: Tuple[] = []; r.spend(Math.max(1, m));
          for (let j = 0; j < m; j++) { const z = Math.max(-3, Math.min(3, bell(r))), before = dp(t.mean + t.sd * z, 1), now = dp(t.mean + t.tie * t.sd * z + t.own * bell(r) + t.gain[i], 1); t.sum[i] += now; t.before[i] += before; if (i && t.shown[0] && (j % 10 === 9 || j === m - 1)) { const n = t.shown[i] + j + 1, raw = t.sum[i] / n - t.sum[0] / t.shown[0], tr = t.trail[i] ??= []; tr.push([raw, raw - t.tie * (t.before[i] / n - t.before[0] / t.shown[0])]); if (tr.length > 60) tr.shift() } out.push(row([before, now])) } t.shown[i] += m; w().used += m;
          return new List(out);
        },
        decide: (_v, [h, v]) => { const t = held(h, 'decide'), i = int(v ?? null, 'the idea', 0, t.k); r.spend(10); t.said = i; if (i) w().yes.push([t, seen(t, i)]); const road = t.id % 40; if (i === t.best) { t.s = 4; r.good++; r.emit('send', { road, late: false }) } else { t.s = 3; r.lost++; r.blame(i ? `shop ${t.id}: idea ${i} ${t.gain[i] < 0 ? 'is worse than' : 'is no better than'} the old shop. It only looked better` : `shop ${t.id}: idea ${t.best} really brings ${dp(t.gain[t.best], 1)} coins more, and you missed it`); r.emit('lost', { road }) } return null },
      };
    },
    judge: r => r.world.used > r.world.people ? `you asked ${r.world.used} people, and only ${r.world.people} were allowed` : '',
    score: r => r.world.used, unit: 'people asked',
    view: r => {
      const w = r.world, t: Trial = w.list[Math.max(0, w.i)], gains = Array.from({ length: t.k }, (_, i) => dp(seen(t, i + 1), 1)), top = t.said || 1 + gains.indexOf(Math.max(...gains)), tr = (t.trail[top] ?? []) as number[][], yes = w.yes.slice(-8) as [Trial, number][];
      return [
        { kind: 'bars', label: `Shop ${t.id}: coins each idea seems to bring. Worth it from ${t.matters}${t.s ? '. Bright: truly better' : ''}${t.s === 3 && t.said ? '. Red: your yes' : ''}`, v: gains, names: gains.map((_, i) => `${i + 1}`), limit: t.matters, mark: t.s && t.best ? [t.best - 1] : [], bad: t.s === 3 && t.said ? [t.said - 1] : [] },
        { kind: 'line', label: `Idea ${top}: its gain while more people came. Dashed: with their last month taken into account`, v: tr.map(x => dp(x[0])), v2: tr.map(x => dp(x[1])), limit: t.matters },
        { kind: 'cells', label: `Your yeses: gain you saw > after a year. Red: luck. Asked ${w.used} of ${w.people} people`, v: yes.map(([o, g]) => `${dp(g, 1)} > ${dp(o.gain[o.said!], 1)}`), bad: yes.flatMap(([o], i) => o.s === 3 ? [i] : []) },
      ];
    },
    hints: ['Read the red boxes in the third panel. You saw a gain of several coins. A year later it was gone. And you stopped at exactly the moment when the line stood high.', 'Luck pushes a gain above "twice the usual luck" about 2 times in 100, if you look once. You look 40 times, at up to 12 ideas. How many chances did you give to luck? And look at the dashed line: why is it so much calmer?', 'Decide how many people you need before you look at any gain, and then look once. A first group of 20 for each idea only tells you how much people vary. The number you need grows with that spread squared, and shrinks with shop.matters squared. With many ideas in one shop, ask for more proof from each: 2 times luck for one idea, nearly 3 for twelve. Somebody who spent much last month spends much now, under any lamp. Take that away first, and you need only about a quarter of the people.', 'def spread(coins): ...         # the variance of one group\n\nstrict = 2 + ...              # grows with shop.ideas\ngroups = [[now - before for before, now in ask(shop, i, 20)] for i in range(shop.ideas + 1)]\ns = ...                       # the average variance of the groups\nneed = 2 * s * ((strict + 1.3) / shop.matters) ** 2\n# ask the missing people for every group, also for the old shop\ngain = ...                    # best idea against the old shop\nluck = math.sqrt(2 * s / len(groups[0]))\ndecide(shop, best if gain > strict * luck else 0)'],
    card: { name: 'A/B testing: power, peeking, multiple comparisons and CUPED', plain: 'Fix the number of people first, from the spread and the smallest effect you care about. If you look after every few people and stop when it looks good, luck will give you a winner even when nothing changed. With many ideas, each needs stronger proof. Taking away what was known before the test (CUPED) removes noise without adding people.', work: 'Every product team with experiments meets this. The rule of thumb is 16 * variance / effect ** 2 people for each group: that finds a real effect 8 times in 10, with 5 false alarms in 100. People who must look early use sequential tests, which ask for more proof at every look. In the game the coins are bell-shaped and each person comes once. Real spending has a few huge buyers, the same person must always see the same version, and new things look good for a week because they are new.', practise: 'In Python: 1,000 tests with no difference at all. Look once after 1,000 people, then look after every 50. Count the false winners at 5 percent. The second number will be about five times the first', say: 'A colleague says: the test reached p = 0.04 on day three, so we stopped and shipped it. What do you ask?', twist: 'You recommend ten changes at this standard, and most ideas do nothing. How many of your ten are false? Multiply it out for one good idea in ten. This is why some teams control the share of false discoveries, not only the error of each test.' },
    found: ['The baker hangs up the blue lamp. It brings four coins a day more, today and every day after.', 'In the drawer lie the notes of an old test. Under it is written, in a hand that presses hard: "Still not better. Look again tomorrow." The same line stands on the next 60 pages. On the last one it says: "At last." Sunniva looks away. "I was young," she says.'],
  },
  {
    id: 'you-may-like', place: 'network', storm: .4, words: ['Went home with a book', 'Went home with nothing', 'Still to come'],
    title: 'You may also like', job: 'Find a book for every visitor', need: [.65, .5, .53], sizes: ['60 visits, 30 books', '130 visits, 50 books', '240 visits, 70 books and 20 new ones'], par: 80,
    brief: ['The harbour library kept its lamp on all these years. People come in out of the rain, and they do not know what they want. There is room for 2 books on the table by the door. A reader looks at the first one, and takes it if they like it. Only if not, they look at the second.', 'For every visitor, call offer(reader, books) with one or two books. The visit counts if they go home with one. Nobody borrows a book twice, and somebody who refused a book will refuse it again. The same readers come back all night, so every visit tells you something.', 'People in Lowmere are odd. Those who read about knots also like soup. The shelves do not know this, but the loans do. In the rush, 20 new books arrive that nobody has ever borrowed. Their writers were promised that at least 8 of them find a reader before morning.'], calls: [['is_open()', 'free', 'True while visitors are still coming'], ['next_reader()', '1 tick', 'The next visitor. .id is a number, and the same reader comes again and again. .had is the set of book ids this reader has had already'], ['offer(reader, books)', '5 ticks', 'Put up to 2 different books on the table, best first. The reader looks at them from first to last and takes the first one they like. Gives back that book, or None'], ['stock()', '1 tick', 'All books in the house now, a list. Each has .id and .shelf. New books come during the night'], ['LOANS', 'free', 'Last month: a list of pairs (reader id, book id)'], ['press(notes, width)', '1 tick a note, 12 times a night', 'Presses notes into short rows. A note is (reader id, book id, truth) or (reader id, book id, truth, weight). Gives two dicts, readers and books: id -> a tuple of width numbers (1 to 8), chosen so that a reader\'s row times a book\'s row, number by number and added up, comes close to the truth of each note']],
    start: `# Offers what everybody borrows.
count = {}
for reader_id, book_id in LOANS:
    count[book_id] = count.get(book_id, 0) + 1

while is_open():
    reader = next_reader()
    left = [book for book in stock() if book.id not in reader.had]
    left.sort(key=lambda book: count.get(book.id, 0), reverse=True)
    taken = offer(reader, left[:2])
    if taken:
        count[taken.id] = count.get(taken.id, 0) + 1
`,
    setup(r, w) {
      const K = [2, 4, 5][w], R = [12, 16, 24][w], past = [20, 60, 120][w], B = [30, 50, 70][w], fresh = [0, 0, 20][w], V = [60, 130, 240][w], late = [0, 2, 3][w], hits = [.4, .1, .06][w], real = new Map<Val, any>();
      const mix = (i: number, second: number, p: number) => { const a = Array(K).fill(0), main = i % K; a[main] = 1; if (r.rnd() < p) a[(main + 1 + Math.floor(r.rnd() * (K - 1))) % K] = second; return a };
      const books = shuffle(Array.from({ length: B + fresh }, (_, i) => mix(i, .35, .2)), r.rnd).map((taste, i): Book => { const main = taste.indexOf(1); return { h: new Host('book', { id: i + 1, shelf: SHELVES[r.rnd() < .5 ? main % 5 : Math.floor(r.rnd() * 5)] }), id: i + 1, taste, main, at: i < B ? 0 : 1 + Math.floor((i - B) / fresh * V * .75), shows: 0, loans: 0 } }), hit = books.map(() => r.rnd() < hits ? .45 : 0);
      const readers = shuffle(Array.from({ length: R + past }, (_, i) => mix(i, .35, 1)), r.rnd).map((taste, i): Reader => { const had = new PSet(); return { h: new Host('reader', { id: i + 1, had }), id: i + 1, taste, main: taste.indexOf(1), likes: books.map((b, j) => r.rnd() < Math.min(.92, .02 + .82 * taste.reduce((s: number, x: number, k: number) => s + x * b.taste[k], 0) + hit[j])), had: new Set(), seen: new Map() } });
      const loans: Tuple[] = [], order = books.slice(0, B).map((b, j) => ({ b, k: r.rnd() + hit[j] })).sort((a, b) => b.k - a.k).map(x => x.b);
      for (const p of readers.slice(late)) { let n = 0; const most = [5, 8, 12][w]; for (const b of order) if (n < most && p.likes[b.id - 1] && r.rnd() < .55) { p.had.add(b.id); p.h.at.had.m.set(b.id, b.id); loans.push(new Tuple([p.id, b.id])); b.loans++; n++ } }
      for (const b of books) real.set(b.h, b); for (const p of readers) real.set(p.h, p); const visits = shuffle(Array.from({ length: V }, (_, i) => i % R), r.rnd).map(i => readers[i]);
      r.total = V; r.dawn = V * 40000; r.world = { K, books, readers, visits, i: -1, real, loans: new List(shuffle(loans, r.rnd)), open: false, ink: INK, rate: [] as number[], shown: null, month: new Set(loans.map(t => t.a[0] * 1000 + t.a[1])), rows: readers.slice(0, R).sort((a, b) => a.main - b.main).slice(0, 20), cols: [...books.slice(0, B).slice(0, w > 1 ? 44 : 50), ...books.slice(B, B + 16)].sort((a, b) => a.main - b.main) };
    },
    consts: r => ({ LOANS: r.world.loans }),
    api: r => {
      const w = () => r.world, here = () => w().books.filter((b: Book) => b.at <= Math.max(0, w().i));
      const end = (ok: boolean) => { w().open = false; const road = w().visits[w().i].id % 40; w().rate.push(ok ? 1 : 0); if (ok) { r.good++; r.emit('send', { road, late: false }) } else { r.lost++; r.emit('lost', { road }) } };
      return {
        press: (_v, [x, k]) => {
          if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `press() needs a list of notes, not ${typeName(x ?? null)}`); const K = int(k ?? null, 'the width', 1, 8), n = x.a.length; if (!n) raise('ValueError', 'press() needs at least one note'); if (n > 20000) raise('ValueError', `press() takes at most 20000 notes, not ${n}`); if (w().ink <= 0) raise('RuntimeError', `the press has no ink left. It can be used ${INK} times a night`);
          const ids = [new Map<Val, number>(), new Map<Val, number>()], at = [new Int32Array(n), new Int32Array(n)], X = new Float64Array(n), W = new Float64Array(n);
          x.a.forEach((t: Val, i: number) => { if (!(t instanceof Tuple || t instanceof List) || t.a.length < 3 || t.a.length > 4) raise('TypeError', 'a note must be (reader id, book id, truth) or (reader id, book id, truth, weight)'); for (const s of [0, 1]) { const id = t.a[s]; if (typeof id !== 'number' && typeof id !== 'string') raise('TypeError', `a note needs ids, not ${typeName(id ?? null)}`); if (!ids[s].has(id)) ids[s].set(id, ids[s].size); at[s][i] = ids[s].get(id)! } X[i] = typeof t.a[2] === 'boolean' ? +t.a[2] : num(t.a[2] ?? null, 'the truth'); W[i] = t.a.length > 3 ? num(t.a[3] ?? null, 'the weight') : 1; if (Math.abs(X[i]) > 1000) raise('ValueError', `a truth of ${X[i]} is too far from 0 and 1`); if (!(W[i] >= 0 && W[i] <= 1000)) raise('ValueError', `a weight must be between 0 and 1000, not ${W[i]}`) });
          w().ink--; r.spend(n); r.emit('heat', { n: Math.min(1, n / 4000) }); const V = factor(r, at[0], at[1], X, W, ids[0].size, ids[1].size, K); return new Tuple(ids.map((m, s) => { const d = new Dict(); for (const [id, i] of m) d.m.set(id as any, [id, row([...V[s].subarray(i * K, i * K + K)])]); return d }));
        },
        next_reader: () => { if (w().open) { r.blame(`reader ${w().visits[w().i].id} was offered nothing`); end(false) } r.spend(1); if (r.left <= 0) return null; w().open = true; r.emit('arrive', { id: ++w().i + 1 }); return w().visits[w().i].h },
        stock: () => { r.spend(1); return new List(here().map((b: Book) => b.h)) },
        offer: (_v, [h, x]) => {
          const p: Reader = real(r, h, 'offer', 'a reader from next_reader()'); if (!p.likes) raise('TypeError', 'offer() needs the reader first, then the books'); if (!w().open || p !== w().visits[w().i]) raise('ValueError', `reader ${p.id} is not at the table now`); if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `offer() needs a list of books, not ${typeName(x ?? null)}`); if (x.a.length > OFFER) raise('ValueError', `there is room for ${OFFER} books on the table, not ${x.a.length}`);
          const bs: Book[] = x.a.map((b: Val) => { const y = real(r, b, 'offer', 'books from stock()'); if (!y.shows && y.shows !== 0) raise('TypeError', 'offer() needs books from stock(), not a reader'); return y }); if (new Set(bs).size < bs.length) raise('ValueError', 'the same book lies on the table twice'); r.spend(5);
          let got: Book | null = null; for (const b of bs) { b.shows++; if (!p.had.has(b.id) && p.likes[b.id - 1]) { got = b; break } p.seen.set(b.id, w().i) } w().shown = { p, bs, got };
          if (got) { p.had.add(got.id); p.h.at.had.m.set(got.id, got.id); got.loans++ } else r.blame(`reader ${p.id} liked none of the ${bs.length} books on the table`); end(!!got); return got ? got.h : null;
        },
      };
    },
    judge: r => { const n = r.world.books.filter((b: Book) => b.at), lent = n.filter((b: Book) => b.loans).length; return n.length && lent < 8 ? `only ${lent} of the ${n.length} new books found a reader, and 8 were promised` : '' },
    score: r => r.lost, unit: 'people with empty hands',
    view: r => {
      const w = r.world, books: Book[] = w.cols, readers: Reader[] = w.rows, now = w.shown, v: number[] = []; for (const p of readers) for (const b of books) v.push(now && now.p === p && now.bs.includes(b) ? 2 : p.seen.has(b.id) ? 3 : p.had.has(b.id) ? p.h.at.had.m.has(b.id) && w.month.has(p.id * 1000 + b.id) ? 1 : 4 : b.at > Math.max(0, w.i) ? 5 : 0);
      const rate = w.rate as number[], run = rate.map((_, i) => { const x = rate.slice(Math.max(0, i - 19), i + 1); return Math.round(100 * x.reduce((s, y) => s + y, 0) / x.length) }).slice(-80), fresh = w.books.filter((b: Book) => b.at);
      return [
        { kind: 'grid', label: 'Rows: readers. Columns: books. Filled: last month. Green: taken. Red: refused. Bright: now', w: books.length, v },
        { kind: 'bars', label: 'How often each of these books lay on the table tonight. Red: nobody has ever taken it', v: books.map(b => b.shows), bad: books.flatMap((b, i) => b.loans ? [] : [i]) },
        { kind: 'line', label: `Of the last 20 visitors, how many of 100 got a book${fresh.length ? `. New books with a reader: ${fresh.filter((b: Book) => b.loans).length}, promised 8` : ''}`, v: run, max: 100, limit: Math.round(100 * r.night.need[r.wave]), least: true },
      ];
    },
    hints: ['Look at the bars. A few books lie on the table all night, and most are never shown. The books that you show are borrowed, so they count more, so you show them. And the red squares in one row: you offer the same reader the same refused book.', 'In the first panel, readers with the same taste stand together. Do you see the blocks? A reader who took three books of one block will probably like a fourth. You cannot ask the shelves for the blocks. Who can tell you?', 'press() finds a short row of numbers for each reader and each book, from notes. If all your notes say 1, the easiest answer is 1 for everybody, and you have learned nothing. So it needs notes with 0 as well: a refused book is a clear 0. Some books that a reader never borrowed are a weak 0, with a small weight, because perhaps they never saw them. A second book behind a taken one was not looked at at all. Press again now and then. And a new book has no notes, so it is never shown, so it never gets notes. Who gives it the first chance?', 'notes = [(r, b, 1) for r, b in LOANS]\n# plus, for each loan, about 3 random books this reader did not borrow:\n#     (r, other, 0, 0.3)\nreaders, books = press(notes, 6)\n\ndef fit(reader, book):      # what if one of them has no row yet?\n    return sum(x * y for x, y in zip(readers[reader.id], books[book.id]))\n\n# first place: the best fit that was not refused and not had\n# second place: ... a new book that has no reader yet, if there is one\n# after offer(): a note 1 for the taken book, a note 0 for each one refused before it\n# every 24 visits: press again'],
    card: { name: 'Matrix factorisation, implicit feedback, cold start and feedback loops', plain: 'Put readers and books in one big table, mostly empty. Matrix factorisation gives each row and each column a few numbers whose products rebuild the known cells, and so it guesses the empty ones. Loans only say yes, so you must add weak noes yourself. And the system learns only from what it showed, so some places must be kept for things it does not know yet.', work: 'Shops, music, films and news feeds work like this. The press in the game is the real method: alternating least squares, on small data. The best known version for loans and clicks counts every empty cell as a weak no. Large systems first pick a few hundred candidates with such rows, then a second model ranks them. The first place is seen more often than the second, so clicks must be corrected for the place. In the game a reader either likes a book or not, and never changes.', practise: 'Write the press yourself: 30 lines of numpy with gradient descent on (truth - p @ q) ** 2 plus a small penalty. Try it on the MovieLens 100k data and measure recall at 10 against a list of the most popular films', say: 'Your new recommender beats the old one on last month\'s clicks, and loses in the live test. How is that possible? Think of who chose what people could click last month.', twist: 'You keep one place of two for new books. That is a lot. How would you give away fewer places and still learn fast? Look up Thompson sampling. And what do you show a reader who has never been here, at the first visit?' },
    found: ['A man who came in for the rain goes home with a book on knots, and one on soup. He does not know that anybody else is like him. There are four of them.', 'On the shelf by the door is a book that was never borrowed in thirty years. It lies on the table now, in the second place. Somebody stops, and opens it.'],
  },
  {
    id: 'the-mirror-room', place: 'river', storm: .8, boss: true, words: ['Judged right', 'Judged wrong', 'Still at sea'],
    title: 'The mirror room', job: 'Say which ships need a pilot, all night long', need: [.75, .74, .69], sizes: ['60 ships', '260 ships, a book kept up to date', '700 ships, and the harbour changes'], par: 153,
    brief: ['The biggest mirror looks out to sea. When a ship comes into sight, it shows the ship as it will be tomorrow: safe at the quay, or sitting on the sandbank. That is what it did for years. Tonight it must learn again, and you must keep it true until morning.', 'For every ship say decide(ship, True) to send a pilot, or decide(ship, False) to let it come in alone. It counts if ships that would touch the sand get a pilot, and the others do not. With a pilot on board no ship touches the sand. The harbour book knows six numbers about each ship, and PAST holds the ships of the last years.', 'From midnight on, the clerks keep the book up to date. When something happens to a ship, they write it down, also days later. Old gauges break during the night and are replaced by whatever is in the drawer. And in the rush, remember that a sandbank is only sand: the tide can clear it away, and a storm can bring it back in another place. "It was perfect in the test," says Sunniva. "They always are."'], calls: [['is_open()', 'free', 'True while ships are still coming'], ['next_ship()', '1 tick', 'Sleep until the next ship is in sight. It has .id and .day'], ['value(ship, field, day=None)', '1 tick', 'What the harbour book says about a ship. Without a day: the newest entry. With a day: the entry that was there at the end of that day, or None if there was none yet'], ['decide(ship, pilot)', '10 ticks', 'True sends a pilot, False lets the ship come in alone. Decide before the next ship comes'], ['news()', '1 tick a ship', 'Ships whose night is over since you last asked, about 5 ships later. .pilot is what you decided. .sand is True if the ship touched the sand'], ['train(rows, truths)', '2 ticks a row', 'Learns from rows of numbers and a list of True or False. Gives one weight for each number and at the end the base. weights times numbers, plus the base, is above 0 for True. Example: train([[1, 5], [2, 3]], [True, False])'], ['PAST', 'free', 'Ships of the last years, a list. Each has .day, and .sand. There were no pilots then'], ['FIELDS', 'free', 'The names of the numbers in the harbour book']],
    start: `# Learn from the past, then trust the mirror.
def row(ship):
    return [value(ship, field) for field in FIELDS]

weights = train([row(ship) for ship in PAST], [ship.sand for ship in PAST])

def danger(numbers):
    return sum(w * x for w, x in zip(weights, numbers)) + weights[-1] > 0

while is_open():
    ship = next_ship()
    decide(ship, danger(row(ship)))
`,
    setup(r, w) {
      const N = [60, 260, 700][w], P = [150, 200, 300][w], real = new Map<Val, Ship>(), F = 6;
      // The rule of the sand: which numbers make a ship touch it. It turns when the sandbank moves.
      const dir = (old?: number[]) => { for (;;) { const a = [between(r, .5, 1), between(r, .5, 1), 0, between(r, .5, 1), 0, 0].map((x, i) => x || between(r, .25, .8) * sign(r)); if (old) for (const i of shuffle([0, 1, 2, 3, 4, 5], r.rnd).slice(0, 3)) a[i] = -old[i]; const k = Math.hypot(...a), b = a.map(x => x / k); if (!old || b.reduce((s, x, i) => s + x * old[i], 0) < .25) return b } };
      const rules = [dir()]; rules.push(dir(rules[0]));
      const moves = [[], [], [.2, .38]][w].map(x => Math.round(N * (x + between(r, -.02, .02)))), units = [[], [.4], [.08, .28, .46, .56, .66, .76, .87]][w].map((x, i) => ({ at: Math.round(N * (x + between(r, -.03, .03))), f: [3, 1, 0, 2, 3, 1, 0][i], k: [.0328, 2.205, 3.281, .514, 30.48, .4536, .3048][i] }));
      const make = (id: number, day: number, past: boolean): Ship => {
        const i = past ? -1 : id - 1, z = NORMAL.map(() => Math.max(-2.6, Math.min(2.6, bell(r)))), when = moves.filter(m => i >= m).length, rule = rules[when > 1 ? 1 : 0], pull = 4 * z.reduce((s, x, k) => s + x * rule[k], 0) - [1, 4, -.8][when], danger = r.rnd() < 1 / (1 + Math.exp(-3 * pull));
        const pages = z.map((x, f): [number, number][] => { const u = units.filter(u => u.f === f && i >= u.at).reduce((k, u) => k * u.k, 1), v = Math.max(0, NORMAL[f][0] + NORMAL[f][1] * x) * u; return [[day - 1 - Math.floor(r.rnd() * 20), dp(v * between(r, .8, 1.2), u < 1 ? 2 : 1)], [day, dp(v, u < 1 ? 2 : 1)]] });
        const o: Ship = { h: new Host('ship', { id, day, sand: past ? danger : null, pilot: null }), id, day, pages, danger, pilot: null, s: 0 }; if (past) after(o, danger); real.set(o.h, o); return o;
      };
      /** What the harbour writes into the book after the visit. A ship that touched the sand threw cargo away and went to the dock. */
      const after = (o: Ship, sand: boolean) => { if (!w) return; const d = o.day + 1; if (sand) { o.pages[1].push([d, dp(o.pages[1][1][1] * between(r, .3, .6), 1)]); o.pages[5].push([d, dp(o.pages[5][1][1] + between(r, 3, 6), 1)]) } };
      const past = Array.from({ length: P }, (_, i) => make(-P + i, i, true)), ships = Array.from({ length: N }, (_, i) => make(i + 1, P + i, false));
      r.total = N; const prep = [15000, 22000, 32000][w]; r.dawn = prep + (N + 5) * GAP; r.world = { real, past, ships, i: -1, told: 0, after, test: 0, tests: [] as number[], right: [] as number[], prep, usual: NORMAL.map((_, f) => { const x = past.map(o => o.pages[f][1][1]), m = x.reduce((a, b) => a + b, 0) / P; return [m, Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / P)] }) };
    },
    consts: r => ({ PAST: new List(r.world.past.map((o: Ship) => o.h)), FIELDS: new Tuple(GAUGES) }),
    api: r => {
      const w = () => r.world, close = (o: Ship, ok: boolean, why: string, late = false) => { o.s = ok && !late ? 4 : 3; const road = o.id % 40; w().right.push(ok && !late ? 1 : 0); w().tests.push(w().test); if (ok && !late) { r.good++; r.emit('send', { road, late: false }) } else { if (late) r.late++; else r.lost++; r.blame(why); r.emit('lost', { road }) } };
      return {
        next_ship: vm => { const o: Ship | undefined = w().ships[w().i]; if (o && !o.s) { o.pilot = false; close(o, false, `nobody decided about ship ${o.id}`) } if (r.left <= 0) return null; r.spend(1); const t = w().prep + ++w().i * GAP - vm.now; if (t > 0) { r.waited += t; vm.sleep(t) } r.emit('arrive', { id: w().i + 1 }); return w().ships[w().i].h },
        value: (_v, [h, f, d]) => { const o: Ship = real(r, h, 'value', 'a ship'), i = GAUGES.indexOf(f); if (i < 0) raise('ValueError', `the book has no field ${r.vm.repr(f ?? null).slice(0, 40)}. FIELDS shows the names`); r.spend(1); const at = d === null || d === undefined ? Infinity : num(d, 'the day'), pg = o.pages[i].filter(p => p[0] <= at); return pg.length ? new Flt(pg[pg.length - 1][1]) : null },
        decide: (vm, [h, x]) => {
          const o: Ship = real(r, h, 'decide', 'a ship from next_ship()'); if (o !== w().ships[w().i]) raise('ValueError', 'you can only decide about the ship that next_ship() gave you last'); if (o.s) raise('ValueError', `you already decided about ship ${o.id}`); if (typeof x !== 'boolean') raise('TypeError', `the second value must be True (send a pilot) or False, not ${typeName(x ?? null)}`); r.spend(10); o.pilot = x;
          const late = vm.now - w().prep - (w().i + 1) * GAP; close(o, x === o.danger, late > 0 ? `the decision about ship ${o.id} came ${late} ticks too late` : x ? `ship ${o.id} got a pilot, but would have come in safely` : `ship ${o.id} came in alone and touched the sand`, late > 0); return null;
        },
        news: () => { const out: Host[] = []; while (w().told < w().i - LAG) { const o: Ship = w().ships[w().told++], sand = o.danger && !o.pilot; o.h.at.pilot = o.pilot; o.h.at.sand = sand; w().after(o, sand); out.push(o.h) } r.spend(Math.max(1, out.length)); return new List(out) },
        train: (_v, [x, y]) => {
          const list = (v: Val, what: string): Val[] => v instanceof List || v instanceof Tuple ? v.a : raise('TypeError', `train() needs a list of ${what}, not ${typeName(v ?? null)}`), rows = list(x, 'rows'), truths = list(y, 'truths'); if (rows.length !== truths.length) raise('ValueError', `there are ${rows.length} rows but ${truths.length} truths`); if (rows.length < 5) raise('ValueError', `train() needs at least 5 rows, not ${rows.length}`); if (rows.length > 3000) raise('ValueError', `train() takes at most 3000 rows, not ${rows.length}`);
          const d = list(rows[0], 'rows, and each row a list of numbers').length; if (d < 1 || d > 20) raise('ValueError', `a row must have 1 to 20 numbers, not ${d}`); const X = rows.map((q, i) => nums(q, `row ${i}`, d)); X.forEach((q, i) => { if (q.some(v => Math.abs(v) > 1e9)) raise('ValueError', `row ${i} has a number that is too big to learn from`) }); const Y = truths.map((v, i) => typeof v === 'boolean' ? +v : v === 0 || v === 1 ? v as number : raise('TypeError', `truth ${i} must be True or False, not ${typeName(v)}`));
          r.spend(2 * rows.length); const f = logistic(X, Y); w().test = Math.round(100 * X.filter((q, i) => +(q.reduce((s, v, k) => s + v * f[k], f[d]) > 0) === Y[i]).length / X.length); r.emit('heat', { n: Math.min(1, rows.length / 400) }); return new List(f.map(v => new Flt(v)));
        },
      };
    },
    score: r => r.lost + r.late, unit: 'wrong decisions',
    view: r => {
      const w = r.world, n = w.i + 1, live: Ship[] = w.ships.slice(Math.max(0, n - 12), Math.max(1, n)), own = (o: Ship, f: number) => o.pages[f][1][1], usual = w.usual as number[][], far = usual.map(([m, sd], f) => { const x = (live.reduce((s, o) => s + own(o, f), 0) / live.length - m) / sd; return dp(Math.max(-6, Math.min(6, x)), 1) });
      const right = w.right as number[], from = Math.max(0, right.length - 80), run = right.slice(from).map((_, k) => { const x = right.slice(Math.max(0, from + k - 29), from + k + 1); return Math.round(100 * x.reduce((s, y) => s + y, 0) / x.length) }), late: Ship[] = w.ships.slice(Math.max(0, n - 30), n);
      let sad: Ship | null = null; for (let k = w.told - 1; k >= Math.max(0, w.told - 60) && !sad; k--) if (w.ships[k].danger && !w.ships[k].pilot) sad = w.ships[k]; sad ??= w.past.find((o: Ship) => o.danger); const o = sad!, later = o.pages.map(x => x.length > 2), book = GAUGES.flatMap((g, f) => later[f] ? [`${g} ${Math.round(own(o, f))}`, `now ${Math.round(o.pages[f][o.pages[f].length - 1][1])}`] : later.includes(true) ? [] : [`${g} ${Math.round(own(o, f))}`]);
      return [
        { kind: 'line', label: `Right of the last 30 ships: ${run[run.length - 1] ?? 0} of 100. Dashed: what the test promised. ${late.filter(x => x.pilot).length} pilots, ${late.filter(x => x.danger && x.pilot === false).length} on the sand`, v: run, v2: w.tests.slice(from), max: 100, limit: Math.round(100 * r.night.need[r.wave]), least: true },
        { kind: 'bars', label: 'Each gauge: the last 12 ships against the past, in usual steps. Red: something is wrong with it', v: far, names: GAUGES, bad: live.length > 5 ? far.flatMap((x, f) => Math.abs(x) > 1.4 ? [f] : []) : [] },
        { kind: 'cells', label: `Ship ${o.id < 0 ? `${-o.id} of the past` : o.id} touched the sand. The book on its day. Red: what the clerks made of it later`, v: book, bad: book.flatMap((x, i) => x.startsWith('now') ? [i] : []) },
      ];
    },
    hints: ['Compare the two lines in the first panel. The dashed one is what your training promised: often above 95 of 100. The other one is the harbour. Now look at the red boxes below. When were these numbers written, and does the mirror have them when a ship is still at sea?', 'There are four separate faults in this house, so look for one after the other. The past was read as it is today, not as it was on ship.day. A red gauge counts in another unit. The sand has moved, and your weights are from before. And ship.sand is False for every ship with a pilot. What does a mirror learn from that?', 'Read old ships with value(ship, field, ship.day). Keep the numbers that you used for each decision, and learn from exactly those. For every gauge compare the middle of the last nine values with the middle of the past: if it is far off, multiply it back. Learn again during the night, from the last 50 to 150 ships that had no pilot, because only they show the truth. And do not trust a new mirror because it is new: test it against the old one on ships that neither has seen.', 'served = {}             # ship.id -> the numbers used for the decision\nknown = [...]           # (numbers, sand), first from PAST on ship.day\n\nwhile is_open():\n    ship = next_ship()\n    numbers = served[ship.id] = same_units(page(ship))\n    decide(ship, danger(hung, numbers))\n    for old in news():\n        if ...:                      # which ships tell the truth?\n            known.append((served[old.id], old.sand))\n    # after every ten new ones:\n    test, before = known[-25:], known[:-25]\n    # train on the last 40 and on the last 150 of before\n    # hang the better one only if it beats the old mirror on test'],
    card: { name: 'ML systems: point-in-time features, training-serving skew, drift, feedback loops and safe rollout', plain: 'A model is only as good as the numbers it gets at the moment it is used. Train on what was known at that moment, not on what was written later. Log what the live system really saw. Watch the inputs for sudden changes. Learn again when the world moves, and let every new model beat the old one on fresh cases before it takes over.', work: 'This is the daily work of ML engineers, in fraud detection, credit and delivery times. Feature stores exist for the join by date (as of, or point in time). Monitors compare live inputs with the training data. A decision that hides its own result, like a pilot, a blocked payment or a refused loan, is called selective labels: teams let a small random part through to keep learning. A new model first runs in the shadow of the old one, then on a few percent of the traffic. In the game the truth arrives soon and is always right. At work it may take months and be wrong.', practise: 'Take any table with dates. Build the training rows twice: once with the newest values, once with a join as of the date (pandas.merge_asof). Compare the two test scores, and say which one you believe', say: 'A model has 0.97 in the offline test and is no better than a coin in production. Name four causes, and the first query you would run for each', twist: 'After the tide has cleared the bank away, a mirror that is too afraid sends pilots to safe ships, and nobody ever finds out. How many ships would you let in alone to notice it, and which ones? What if a mistake cost a life and not an hour of digging?' },
    found: ['Morning. Seven hundred ships lie at the quay, or have gone on. In the big mirror the sea is empty, and it is the same sea as in the window.', 'Sunniva turns the mirror until the Far Light stands in it, very small. It blinks as it does every night. In the glass the blinks run the other way, and for a moment they are letters. She writes them down, looks at them, and does not trust them. She looks again. "It is still the same," she says. The tenth word is WHEN.'],
  },
];
