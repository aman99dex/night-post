import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { shuffle, gap, py, js, num, question, answer, W, Flt, Host } from '../kit.ts';

const gauss = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const row = (a: number[]) => new Tuple(a.map(x => new Flt(x)));
const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s };
/** A list or tuple of n numbers from the player, or a clear error. */
const nums = (x: Val, what: string, n: number): number[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${what} must be a list of ${n} numbers, not ${typeName(x ?? null)}`); if (x.a.length !== n) raise('ValueError', `${what} must have ${n} numbers, but it has ${x.a.length}`); return x.a.map((v: Val, i: number) => num(v, `number ${i} in ${what}`)) };

// ---- who is near ----
const KINDS = ['rain', 'snow', 'fog', 'clear'], TOOLS = ['needle', 'air', 'wool', 'cloud'], UNIT = [[1000, 4], [6, 2], [40, .6], [1900, 230]];
type Old = { z: number[]; m: number[]; k: number };

// ---- blame backwards ----
/** layers[layer][wheel] holds one dial for each number that comes in, then the wheel's own dial. */
type Net = number[][][];
/** What every wheel gives, layer by layer, beginning with the numbers that go in. */
const turnOver = (net: Net, x: number[]) => { const out = [x]; for (const layer of net) { const a = out[out.length - 1]; out.push(layer.map(d => { let s = d[a.length]; for (let i = 0; i < a.length; i++) s += d[i] * a[i]; return Math.tanh(s) })) } return out };
/** The valley from above, 30 places wide and 16 high. North is up. */
const PLACES = Array.from({ length: 480 }, (_, i) => [(i % 30 + .5) / 15 - 1, 1 - (Math.floor(i / 30) + .5) / 8]);
/** Where the machine says rain. */
const wet = (net: Net) => PLACES.map(p => turnOver(net, p)[net.length][0] > 0);
/** On how many of 100 places two such maps differ. */
const differ = (a: boolean[], b: boolean[]) => 100 * a.filter((x, i) => x !== b[i]).length / a.length;
/** For each dial: how fast (guess - truth) squared grows when that dial grows. */
const slopes = (net: Net, x: number[], truth: number): Net => {
  const out = turnOver(net, x), g: Net = []; let err = out[net.length].map(y => 2 * (y - truth));
  for (let l = net.length - 1; l >= 0; l--) { const e = err.map((v, j) => v * (1 - out[l + 1][j] ** 2)); g[l] = net[l].map((_, j) => [...out[l], 1].map(a => a * e[j])); err = out[l].map((_, i) => e.reduce((s, v, j) => s + v * net[l][j][i], 0)) } return g;
};
const turn = (net: Net, blame: Net, rate: number) => net.forEach((l, i) => l.forEach((d, j) => d.forEach((_, k) => { const s = blame[i][j][k]; d[k] = Math.max(-6, Math.min(6, d[k] - rate * Math.max(-9, Math.min(9, Number.isFinite(s) ? s : 0)))) })));

// ---- word distances ----
/** Each official word and the words that stand near it in the books. Neighbours in the sky share some of them. */
const COMPANY: Record<string, string> = {
  rain: 'coat gutter puddle roof barrel umbrella mud drip', drizzle: 'collar moss coat grey damp sheep sleeve slate', fog: 'bell lantern slow harbour lost grey horn shapes', snow: 'shovel sledge boots silent white chimney tracks drift',
  gale: 'shutters sails trees slates harbour roared rope chimney', heat: 'shade well bees dust hats straw asleep river', frost: 'pipes window garden breath cracked pond gloves white', thunder: 'dog flash cellar hills counted roared candle milk',
  dew: 'spider grass dawn boots silver bare meadow early', hail: 'glass bounced bruised apples bucket roof stones duck', breeze: 'washing kite sails open leaves gentle curtain meadow', flood: 'river boat bridge upstairs sandbags mud carried cellar',
};
const PLAIN = 'old again morning night little long today still'.split(' ');
const cosine = (a: Float64Array, b: Float64Array) => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i] } return ab / Math.sqrt(aa * bb || 1) };

// ---- which word matters ----
/** Things that telegrams talk about, and what each one needs. The need is the clue that a person would use. */
const NEEDS = 'lamp:oil,mill:corn,cart:a wheel,roof:tiles,bell:a rope,boat:tar,bridge:planks,stove:coal,clock:winding,well:a bucket,horse:hay,gate:a hinge,kite:string,barrel:hoops,sledge:wax,door:a key'.split(',').map(x => x.split(':'));
type Word = { text: string; thing: boolean; asks: number[]; offers: number[]; means: number[] };
type Wire = { words: Word[]; at: number; right: number[]; blend: number[]; said: number[]; s: number };
/** Shares by the hidden rule: the fit of two rows in points of plain luck, and 2.718 times the share for each point more. */
const shareOut = (words: Word[], at: number) => { const q = words[at].asks, p = words.slice(0, at).map(x => dot(q, x.offers) / Math.sqrt(q.length)), top = Math.max(...p), e = p.map(x => Math.exp(x - top)), sum = e.reduce((a, b) => a + b, 0); return e.map(x => x / sum) };

// ---- changed weather ----
/** morning: what .mud says while the day is still open. mud: what the house writes there afterwards. s: 3 wrong or late, 4 right. */
type Morning = { h: Host; rain: number; mud: number; morning: number; guess: number | null; s: number };
const FIELD = ['needle', 'air', 'wool', 'wind', 'cloud', 'mud'], USUAL = [[1000, 8], [9, 4], [40, 3], [30, 7], [900, 180]];
/** Least squares: the weights and the base that make the sum of squared errors smallest. */
const leastSquares = (X: number[][], y: number[]): number[] => {
  const n = X.length, d = X[0].length, mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / n, mx = X[0].map((_, i) => mean(X.map(x => x[i]))), sd = mx.map((m, i) => Math.sqrt(mean(X.map(x => (x[i] - m) ** 2))) || 1), my = mean(y), Z = X.map(x => x.map((v, i) => (v - mx[i]) / sd[i]));
  const A = mx.map((_, i) => [...mx.map((_, j) => Z.reduce((s, z) => s + z[i] * z[j], 0) + (i === j ? 1e-6 * n : 0)), Z.reduce((s, z, k) => s + z[i] * (y[k] - my), 0)]);
  for (let i = 0; i < d; i++) { let p = i; for (let k = i; k < d; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < d; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j <= d; j++) A[k][j] -= f * A[i][j] } }
  const w = A.map((a, i) => a[d] / a[i] / sd[i]); return [...w, my - dot(w, mx)];
};

export const mlB: Night[] = [
  {
    id: 'who-is-near', place: 'ridge', storm: .3, words: ['Told right', 'Wrong or late', 'Still asking'],
    title: 'Who is near', job: 'Find what a day like this one became', need: [.9, .85, .88], sizes: ['40 old days, 2 instruments', '200 old days, 4 instruments', '800 old days, 4 instruments'], par: 258219,
    brief: ['Agnes Thorne keeps the weather house. She has a book with every old day in it: what the instruments showed in the morning, and what the day became. "Weather repeats itself, probably," she says. When Agnes says probably, she means about nine times in ten.', 'All night people come in and show you the numbers of a morning. Find what days like it became, and answer rain, snow, fog or clear. The first one comes after a long quiet evening, so there is time to read the book before.', 'In the bigger books some pages name the wrong weather, at worst one page in six. They were written with cold hands. And one kind of weather can begin in several ways: rain after a warm still morning, and rain after a cold windy one.'], calls: [...W, ['OLD', 'free', 'The old days, a list. old.marks holds the numbers of the instruments, old.became is what the day became'], ['day.marks', 'part of a day', 'The numbers of this morning, in the same order: needle (air pressure, near 1000), air (degrees), wool (grams of a ball of wool that drinks damp air), cloud (height in metres). In the first wave only the first two'], ['answer(day, kind)', '10 ticks', 'Say \'rain\', \'snow\', \'fog\' or \'clear\', before day.due']],
    start: `# Finds the old day that is most like today, and says the same.
def apart(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))

while is_open():
    wait()
    day = take()
    best = min(OLD, key=lambda old: apart(old.marks, day.marks))
    answer(day, best.became)
`,
    setup(r, w) {
      const B = [4, 8, 12][w], N = [40, 200, 800][w], Q = [15, 120, 600][w], D = [2, 4, 4][w], wrong = [0, .12, .22][w], centres: number[][] = [], spread = w ? 2.6 : 4;
      while (centres.length < B) { const c = Array.from({ length: D }, () => gauss(r) * spread); if (centres.every(o => Math.hypot(...o.map((x, i) => x - c[i])) > (w ? 5 : 6))) centres.push(c) }
      // Snow falls on the coldest mornings and fog has the lowest cloud. Rain and clear share the rest.
      const kind: number[] = Array(B).fill(-1), order = (i: number) => centres.map((_, b) => b).filter(b => kind[b] < 0).sort((x, y) => centres[x][i] - centres[y][i]); order(1).slice(0, B / 4).forEach(b => kind[b] = 1); order(D - 1).slice(0, B / 4).forEach(b => kind[b] = 2); order(0).forEach((b, i) => kind[b] = i % 2 * 3);
      const size = centres.map((_, i) => w ? [.18, .14, .12, .1, .09, .08, .07, .06, .05, .04, .04, .03][i] : 1), sum = size.reduce((a, b) => a + b, 0);
      const make = (b: number): Old => { const z = centres[b].map(x => x + gauss(r)); return { z, m: z.map((x, i) => i === 3 ? Math.max(20, Math.round(UNIT[3][0] + UNIT[3][1] * x)) : dp(UNIT[i][0] + UNIT[i][1] * x)), k: kind[b] } };
      const old = Array.from({ length: N }, () => { let u = r.rnd() * sum, b = 0; while (u > size[b] && b < B - 1) u -= size[b++]; const o = make(b); if (r.rnd() < wrong) o.k = Math.floor(r.rnd() * 4); return o });
      const at0 = [6000, 120000, 800000][w]; let t = at0;
      for (let i = 0; i < Q; i++) { const o = make(Math.floor(r.rnd() * B)), l = question(r, t, t + [1200, 9000, 4000][w], i % 40, {}, KINDS[o.k], 'day'); l.h.at.marks = row(o.m); (r.world.z ??= new Map()).set(l, o); t += 1 + gap(r, [700, 3200, 370][w]) }
      Object.assign(r.world, { D, old, shown: old.slice(0, 44), seen: [] as string[], wrong: [] as boolean[], cur: null }); r.world.list = new List(old.map(o => new Host('old day', { marks: row(o.m), became: KINDS[o.k] }))); r.dawn = t + 20000;
    },
    consts: r => ({ OLD: r.world.list }),
    api: r => { const say = answer(r); return { answer: (vm, a) => { const w = r.world, o: Old | undefined = w.z.get(r.byHost.get(a[0])), lost = r.lost + r.late, slow = r.late; say(vm, a); if (o) { w.seen.push(KINDS[o.k] + (r.late > slow ? ', late' : '')); w.wrong.push(r.lost + r.late > lost); w.cur = o } return null } } },
    view: r => {
      const w = r.world, [a, b] = w.D > 2 ? [2, 3] : [0, 1], shown: Old[] = w.shown, cur: Old | null = w.cur, lo = [a, b].map(i => Math.min(...shown.map(o => o.m[i]))), hi = [a, b].map(i => Math.max(...shown.map(o => o.m[i])));
      const at = (o: Old) => [a, b].map((i, j) => Math.max(.02, Math.min(.98, .04 + .92 * (o.m[i] - lo[j]) / (hi[j] - lo[j])))), P = shown.map(at), best = (f: (i: number) => number) => shown.reduce((m, _, i) => f(i) < f(m) ? i : m, 0), n = shown.length;
      const edges: { a: number; b: number; s: 3 | 4 }[] = []; if (cur) { const [x, y] = at(cur), plain = best(i => Math.hypot(...shown[i].m.map((v, k) => v - cur.m[k]))), eye = best(i => Math.hypot(P[i][0] - x, P[i][1] - y)); edges.push({ a: n, b: eye, s: 4 }); if (plain !== eye) edges.push({ a: n, b: plain, s: 3 }) }
      const from = Math.max(0, w.seen.length - 32), gaps = shown[0].m.map((_, i) => shown.slice(1).reduce((s, o, j) => s + Math.abs(o.m[i] - shown[j].m[i]), 0) / (n - 1));
      return [
        { kind: 'graph', label: `${n} old days. ${w.D > 2 ? 'Right: heavier wool. Up: higher cloud' : 'Right: higher needle. Up: warmer air'}. Green line: the day nearest to this morning on the drawing. Red line: the nearest by the plain numbers`, nodes: [...P.map(([x, y], i) => ({ x, y: 1 - y, name: KINDS[shown[i].k][0], s: 1 as const })), ...(cur ? [{ x: at(cur)[0], y: 1 - at(cur)[1], name: 'now', s: 2 as const }] : [])], edges },
        { kind: 'bars', label: 'How far apart two days usually are on each instrument, in plain numbers', v: gaps.map(g => dp(g)), names: TOOLS.slice(0, w.D) },
        { kind: 'cells', label: 'What the last mornings became. Red: you said something else. Red and late: you were right, but too slow', v: w.seen.slice(from), bad: w.wrong.slice(from).flatMap((x: boolean, i: number) => x ? [i] : []) },
      ];
    },
    hints: ['Look at the first panel. The green line joins two points that lie close together. The red line often runs right across the drawing. Both claim to show the nearest day. The second panel says why.', 'A cloud can be 500 metres higher. A ball of wool is never 500 grams heavier. When you add these two differences, which one decides? What would be a fair step for each instrument?', 'Count each difference in usual steps of that instrument: how much it normally moves from day to day. Then the answers get better, and in the last wave they come too late, because you read the whole book for every person. Many old days are nearly the same day. Could a few typical days stand for all of them? One wrong page also does less harm when a whole group votes.', 'middle = [...]   # the average of each instrument\nstep = [...]     # how far it usually is from that average\ndef scale(marks): ...\n\nheads = [...]    # 20 to 40 old days, scaled, far from each other\nfor _ in range(4):\n    # 1. put every day into the group of its nearest head\n    # 2. move each head to the average of its group\n# each group votes on one kind of weather\n# a new morning: find the nearest head, say its kind'],
    card: { name: 'Feature scaling, k-means and nearest neighbours', plain: 'Before you measure a distance, give every feature the same weight, for example by dividing by its usual spread. Then similar things really are near each other. K-means finds the middles of groups by itself, so a new thing is compared with a few middles, not with everything.', work: 'Customer groups, finding similar products, compressing colours, and spotting strange payments. Vector databases use the same trick: an IVF index makes k-means groups first and then searches only the nearest ones. Trees do not need scaling. Distances, k-means and regularised models do.', practise: 'LeetCode 973 K Closest Points to Origin. Then the real tool: scikit-learn, StandardScaler and KMeans, once with the scaler and once without', say: 'You add a new feature to a similarity search, a price in cents, and the results get worse. What do you check first?', twist: 'Start with 12 random old days as heads instead, and run it again. Now and then a rare kind of morning gets no head of its own, and all its answers are wrong. K-means only finds a good place near where it started. How would you choose the starting points, and how many?' },
    found: ['People go home in the dark and know what tomorrow will be, probably.', 'Agnes closes the book. "For forty years I looked at the cloud first, because it had the biggest number," she says. She writes this down too.'],
  },
  {
    id: 'blame-backwards', place: 'floor', storm: .35, words: ['Dials set right', 'Wrong or late', 'Lessons to come'],
    title: 'Blame, backwards', job: 'Say how much each dial was at fault', need: [1, .95, .95], sizes: ['13 dials, 30 lessons', '51 dials, 80 lessons', '197 dials, 200 lessons'], par: 290400,
    brief: ['In the back room of the weather house stands a machine made of brass wheels. Two numbers go in on the left: how far east a place is, and how far north. Wheels turn wheels, and on the right one last wheel says how the weather is there: near -1 is dry, near 1 is very wet. It knew the whole valley until last night. Then somebody leaned on it, and some dials turned. Nobody knows which.', 'A wheel multiplies each number that comes in with one dial, adds everything, adds its own last dial, and passes on math.tanh(sum). The error of a guess is (guess - truth) ** 2. People come in, one after the other, and tell what the weather really is at one place. For each of these lessons you must write blame(machine, marks, truth): for every dial, how fast the error grows when that dial is turned up a little. Agnes then turns every dial a small way against its blame. If the blame is right, the map on the board heals.', 'The code you see is right. It turns each dial by a hair and looks what happens. But people do not wait, and there are bigger machines in the back.'], calls: [['blame(machine, marks, truth)', 'you write this', 'Return the same shape as machine, with a blame for each dial. It must be right within about 2 parts in 100, before the next three lessons have come'], ['machine', 'part of blame()', 'A list of layers. A layer is a list of wheels. A wheel is a list of dials: one for each number that comes in, and at the end its own dial. It is your copy, so you may change it'], ['marks', 'part of blame()', 'The numbers that go into the first layer: east and north, each from -1 to 1'], ['truth', 'part of blame()', 'What the last wheel should have shown'], ['import math', 'free', 'math.tanh(x) squeezes any number into -1 to 1']],
    driver: 'while _next():\n    _turn(blame(_machine(), _marks(), _truth()))\n',
    start: `# Turns each dial a tiny bit, runs the machine again, and looks what the error does.
import math

def run(machine, marks):
    values = marks
    for layer in machine:
        values = [math.tanh(sum(d * v for d, v in zip(wheel, values)) + wheel[-1])
                  for wheel in layer]
    return values[0]

def blame(machine, marks, truth):
    error = (run(machine, marks) - truth) ** 2
    answer = []
    for layer in machine:
        answer.append([])
        for wheel in layer:
            slopes = []
            for i in range(len(wheel)):
                wheel[i] += 0.0001
                more = (run(machine, marks) - truth) ** 2
                wheel[i] -= 0.0001
                slopes.append((more - error) / 0.0001)
            answer[-1].append(slopes)
    return answer
`,
    setup(r, w) {
      const S = [[2, 3, 1], [2, 6, 4, 1], [2, 7, 7, 7, 7, 1]][w], N = [30, 80, 200][w], step = [3000, 5500, 6000][w], rate = [.2, .15, .1][w];
      // The good machine knows the weather. Tonight's machine is the same one with a few dials turned. We take a pair that the right blame can heal in one night.
      let good: Net, net: Net, map: boolean[], lessons: { at: number; due: number; x: number[]; y: number }[];
      for (let tries = 0; ; tries++) {
        good = S.slice(1).map((n, l) => Array.from({ length: n }, () => Array.from({ length: S[l] + 1 }, (_, i) => dp(gauss(r) * (i === S[l] ? .4 : (l ? 1.35 : 2) / Math.sqrt(S[l])), 3)))); map = wet(good); const rain = map.filter(x => x).length / map.length; if (tries < 300 && (rain < .35 || rain > .65)) continue;
        net = structuredClone(good); for (let k = 0; k < [2, 5, 12][w]; k++) { const d = pick(r, pick(r, net)); d[Math.floor(r.rnd() * d.length)] += pick(r, [-1, 1]) * between(r, .8, 1.7) } const sick = differ(wet(net), map); if (tries < 300 && (sick < 22 || sick > 50)) continue;
        lessons = Array.from({ length: N }, (_, i) => { const x = [dp(between(r, -1, 1)), dp(between(r, -1, 1))]; return { at: i * step, due: i * step + step * 3, x, y: dp(turnOver(good, x)[S.length - 1][0], 4) } });
        const trial = structuredClone(net); for (const l of lessons) turn(trial, slopes(trial, l.x, l.y), rate); if (tries >= 300 || differ(wet(trial), map) < 6) break;
      }
      r.total = N; r.dawn = N * step + step * 6; r.world = { S, net, lessons, i: -1, rate, given: null, want: null, real: map, now: wet(net), wrong: [] as number[] };
    },
    api: r => {
      const w = () => r.world, now = () => w().lessons[w().i] ?? raise('RuntimeError', 'no lesson has begun yet');
      return {
        _next: vm => { if (r.left <= 0 || w().i + 1 >= w().lessons.length) return false; const d = w().lessons[++w().i].at - vm.now; if (d > 0) { r.waited += d; vm.sleep(d) } r.emit('arrive', { id: w().i + 1 }); return true },
        _machine: () => new List(w().net.map((l: number[][]) => new List(l.map(d => new List(d.map(x => new Flt(x))))))), _marks: () => row(now().x), _truth: () => new Flt(now().y),
        _turn: (vm, [b]) => {
          if (w().turned === w().i) raise('RuntimeError', 'the dials were already turned for this lesson');
          const net: Net = w().net, { x, y, due } = now(), want = slopes(net, x, y), top = Math.max(...want.flat(2).map(Math.abs));
          if (b === null || b === undefined) raise('TypeError', 'blame() returned nothing. Return a list of layers, each a list of wheels, each a list of numbers, one for each dial'); const shape = (v: Val, what: string, n: number): Val[] => { if (!(v instanceof List || v instanceof Tuple)) raise('TypeError', `${what} must be a list, not ${typeName(v)}`); if (v.a.length !== n) raise('ValueError', `${what} must have ${n} item${n === 1 ? '' : 's'}, but it has ${v.a.length}. It needs the same shape as machine`); return v.a };
          const got: Net = shape(b, 'the answer of blame()', net.length).map((l, i) => shape(l, `layer ${i}`, net[i].length).map((d, j) => nums(d, `the dials of layer ${i}, wheel ${j}`, net[i][j].length)));
          let off = 0, where = [0, 0, 0]; got.forEach((l, i) => l.forEach((d, j) => d.forEach((g, k) => { const e = Math.abs(g - want[i][j][k]); if (!(e <= off)) { off = e; where = [i, j, k] } })));
          const ok = off <= .02 * top + 3e-4, late = vm.now > due; w().turned = w().i; w().given = got; w().want = want; const road = w().i % 40, [i, j, k] = where;
          if (!ok) { r.lost++; r.blame(`lesson ${w().i + 1}: layer ${i}, wheel ${j}, dial ${k} got the blame ${dp(got[i][j][k], 4)}, but a small nudge shows ${dp(want[i][j][k], 4)}`); r.emit('lost', { road }) } else if (late) { r.late++; r.blame(`lesson ${w().i + 1} took too long. The machine was ${vm.now - due} ticks late for the next one`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) }
          if (!late) { turn(net, got, w().rate); if ((w().i + 1) % Math.ceil(r.total / 50) === 0) w().now = wet(net) } return null;
        },
      };
    },
    view: r => {
      const w = r.world, S: number[] = w.S, first = S.map((_, l) => S.slice(0, l).reduce((a, b) => a + b, 0)), want: Net | null = w.want, given: Net | null = w.given, top = want ? Math.max(...want.flat(2).map(Math.abs)) : 0, off = (l: number, j: number, i: number) => !(Math.abs(given![l][j][i] - want![l][j][i]) <= .02 * top + 3e-4);
      const nodes = S.flatMap((n, l) => Array.from({ length: n }, (_, j) => ({ x: .04 + .92 * l / (S.length - 1), y: (j + .5) / n, s: (!want || !l ? 1 : want[l - 1][j].some((_, i) => off(l - 1, j, i)) ? 3 : 4) as 1 | 3 | 4 })));
      const edges = (w.net as Net).flatMap((layer, l) => layer.flatMap((d, j) => d.slice(0, -1).map((_, i) => ({ a: first[l] + i, b: first[l + 1] + j, s: (!want ? 1 : off(l, j, i) ? 3 : Math.abs(want[l][j][i]) > top * .4 ? 2 : 1) as 1 | 2 | 3 }))));
      const x = w.lessons[Math.max(0, w.i)].x, spot = Math.min(15, Math.floor((1 - x[1]) * 8)) * 30 + Math.min(29, Math.floor((x[0] + 1) * 15)); let wl = 0, wj = 0; if (want) { let most = -1; want.forEach((L, l) => L.forEach((d, j) => { const e = Math.max(...d.map((x, i) => Math.abs(x - given![l][j][i]))); if (e > most) { most = e; wl = l; wj = j } })) }
      return [
        { kind: 'graph', label: 'The machine after the last lesson. Red: a wrong blame. Bright: the dials with the most fault', nodes, edges },
        { kind: 'cells', label: want ? `Layer ${wl}, wheel ${wj}, dial by dial: your blame | what a small nudge shows` : 'No lesson yet', v: want ? want[wl][wj].map((x, i) => `${dp(given![wl][wj][i], 3)} | ${dp(x, 3)}`) : [], bad: want ? want[wl][wj].flatMap((_, i) => off(wl, wj, i) ? [i] : []) : [] },
        { kind: 'grid', label: `The valley from above, as the machine sees it. Filled: rain. Red: wrong, ${Math.round(differ(w.now, w.real))} of 100 places. Bright: where the last lesson was. A lesson that comes too late turns no dial`, w: 30, v: w.now.map((x: boolean, i: number) => x !== w.real[i] ? 3 : x ? 1 : 0).map((s: number, i: number) => i === spot ? 2 : s) },
      ];
    },
    hints: ['The answers are right, but look at the ticks. For every single dial you run the whole machine again. Twice as many dials means twice as many runs, and each run is twice as long.', 'Turn one dial in the first layer. Its wheel changes a little, then every wheel after it, then the guess. How much of that way is the same for the next dial on the same wheel?', 'Work from the end. You know how fast the error grows with the last guess: 2 * (guess - truth). If you know how much fault a wheel has, you can give each wheel before it its part: the fault times the dial between them. A wheel that fed several wheels gets the sum of all its parts. And do not forget the squeeze: where a wheel gives y = tanh(x), y grows by 1 - y * y for each small step of x.', '# forward: keep what every wheel gave\ngiven = [marks]\nfor layer in machine:\n    given.append([...])\n\n# backward: one fault for each wheel\nfault = [2 * (given[-1][0] - truth)]\nfor n in range(len(machine) - 1, -1, -1):\n    inner = [f * (1 - y * y) for f, y in zip(fault, given[n + 1])]\n    # a dial\'s blame: inner of its wheel * the number that came in\n    # its own dial: inner * 1\n    fault = [...]   # for each wheel of the layer before: add its parts'],
    card: { name: 'Backpropagation', plain: 'Run forward once and keep every result. Then walk back once and pass the fault from each wheel to the wheels that fed it. This gives the slope for all weights at about the cost of two or three runs, however many weights there are. It is the chain rule from school, with the shared parts worked out only once.', work: 'This is how neural networks are trained, from tiny ones to language models. loss.backward() in PyTorch does exactly this walk. The slow way you started with is still used: it is called a gradient check, and it finds mistakes in hand-written backward code. It is also why training needs much more memory than answering: all the forward results must be kept. In the game the lessons come from a machine that was right before, so a perfect setting exists. Real data gives no such promise.', practise: 'Write a class Number in 60 lines that remembers how it was made, with + and * and tanh, and a backward() method. Then compare its answers with PyTorch', say: 'A model has a million weights. Why does nudging need a million runs, and backpropagation only one forward and one backward?', twist: 'Each step back multiplies by 1 - y * y, which is never more than 1 and often close to 0. What is left of the fault after thirty layers? Real networks use other squeezes, such as ReLU, and short cuts around layers for this reason.' },
    found: ['The last red spot on the map goes out. The machine says rain for the north path, and a wet man comes in from the north path.', 'On the stove in the back room stands a kettle, full. Agnes did not fill it. One of the wheels has a new tooth, cut by hand and very neat. "Not mine," she says. "I am never that neat."'],
  },
  {
    id: 'word-distances', place: 'office', storm: .25, words: ['Told right', 'Wrong or late', 'Still asking'],
    title: 'Hill words', job: 'Say what the old words mean', need: [.9, .9, .92], sizes: ['90 lines, 5 old words', '900 lines, 15 old words', '3,200 lines, 45 old words'], par: 400700,
    brief: ['The weather books were not all written by one hand. Every hill had its own keeper, and every keeper had their own words. One wrote drizzle. Another wrote a word that nobody has used for sixty years. Nobody is left to ask.', 'People bring you such old words. Each one means the same as one of the official words. Find out which. You have nothing but the lines of the books, and they are in no order.', 'In the smallest box a careful keeper sometimes wrote both words into one line. In the bigger boxes you will not be so lucky: who wrote the old word did not need the new one. The first question comes after a long quiet time.'], calls: [...W, ['LINES', 'free', 'All lines of the books, a list. Each line is a tuple of 7 words'], ['OFFICIAL', 'free', 'The official weather words'], ['question.word', 'part of a question', 'The old word somebody asks about'], ['answer(question, word)', '10 ticks', 'Say which official word it is, before question.due']],
    start: `# Which official word stands most often in the same line as the old word?
while is_open():
    wait()
    question = take()
    count = {word: 0 for word in OFFICIAL}
    for line in LINES:
        if question.word in line:
            for word in line:
                if word in count:
                    count[word] += 1
    answer(question, max(count, key=count.get))
`,
    setup(r, w) {
      const K = [4, 8, 12][w], O = [5, 15, 45][w], L = [90, 900, 3200][w], Q = [12, 60, 220][w], off = Object.keys(COMPANY).slice(0, K), topics = off.map(o => COMPANY[o].split(' '));
      const old: string[] = []; while (old.length < O) { const x = pick(r, 'b bl br cl d dr f fl g gr h k kl l m n p pl r sk sl sm sn sw t th tr w'.split(' ')) + pick(r, 'a e i o u oo ai ee'.split(' ')) + pick(r, 'b bble ck dder ft g ggin ke lch lm mmer nt p r rl rrow sk th v zz'.split(' ')); if (!old.includes(x) && x.length > 3) old.push(x) }
      const means = shuffle(old.map((_, i) => i % K), r.rnd), much = off.map((_, i) => 1 / (i + 1) ** [0, .9, 1.35][w]), rare = old.map(() => .5 + r.rnd() * r.rnd() * 3), sum = (a: number[]) => a.reduce((x, y) => x + y, 0), roll = (a: number[]) => { let u = r.rnd() * sum(a), i = 0; while (u > a[i] && i < a.length - 1) u -= a[i++]; return i };
      const lines: string[][] = []; for (let i = 0; i < L; i++) {
        const hill = i < O * 6 || r.rnd() < .4, o = hill ? (i < O * 6 ? i % O : roll(rare)) : 0, t = hill ? means[o] : roll(much), s = new Set([hill ? old[o] : off[t]]); if (!w && hill && r.rnd() < .6) s.add(off[t]); if (r.rnd() < [0, .35, .35][w]) s.add(off[roll(much)]);
        while (s.size < 5) s.add(pick(r, r.rnd() < [.95, .75, .7][w] ? topics[t] : pick(r, topics))); while (s.size < 7) s.add(pick(r, PLAIN)); lines.push(shuffle([...s], r.rnd));
      }
      shuffle(lines, r.rnd); const id = new Map<string, number>(); for (const l of lines) for (const x of l) if (!id.has(x)) id.set(x, id.size); const vec = new Map<string, Float64Array>([...off, ...old].map(x => [x, new Float64Array(id.size)]));
      const seen = new Map<string, number>(); for (const l of lines) for (const a of l) { const v = vec.get(a); if (v) { seen.set(a, (seen.get(a) ?? 0) + 1); for (const b of l) if (a !== b) v[id.get(b)!]++ } }
      let t = [20000, 200000, 900000][w]; for (let i = 0; i < Q; i++) { const o = i < O ? i : Math.floor(r.rnd() * O); question(r, t, t + [5000, 14000, 40000][w], i % 40, { word: old[o] }, off[means[o]], 'question'); t += 1 + gap(r, [1500, 4500, 5000][w]) }
      Object.assign(r.world, { off, old, means, near: old.map(o => off.map(f => cosine(vec.get(o)!, vec.get(f)!))), often: off.map(f => seen.get(f) ?? 0), said: new Map(), cur: -1 }); r.world.lines = new List(lines.map(l => new Tuple(l))); r.dawn = t + [20000, 20000, 45000][w];
    },
    consts: r => ({ LINES: r.world.lines, OFFICIAL: new Tuple(r.world.off) }),
    api: r => { const say = answer(r); return { answer: (vm, a) => { const w = r.world, l = r.byHost.get(a[0]), bad = r.lost; say(vm, a); if (l) { w.cur = w.old.indexOf(l.h.at.word); w.said.set(w.cur, { x: w.off.indexOf(a[1]), ok: r.lost === bad }) } return null } } },
    view: r => {
      const w = r.world, K = w.off.length, seat = (i: number) => [.5 + .44 * Math.cos(2 * Math.PI * i / K - Math.PI / 2), .5 + .44 * Math.sin(2 * Math.PI * i / K - Math.PI / 2)], cur: number = w.cur, said = w.said.get(cur);
      const nodes = [...w.off.map((name: string, i: number) => ({ x: seat(i)[0], y: seat(i)[1], name, s: 1 as const })), ...w.old.map((name: string, i: number) => { const p = w.near[i].map((c: number) => Math.max(0, c) ** 9), sum = p.reduce((a: number, b: number) => a + b, 0) || 1, at = [0, 1].map(k => p.reduce((s: number, x: number, j: number) => s + x * seat(j)[k], 0) / sum), a = i * 2.4, t = w.said.get(i); return { x: at[0] * .93 + .035 + .025 * Math.cos(a), y: at[1] * .93 + .035 + .025 * Math.sin(a), ...(i === cur ? { name } : {}), s: (!t ? 0 : t.ok ? 4 : 3) as 0 | 3 | 4 } })];
      return [
        { kind: 'graph', label: 'A map of the words. Somebody drew it from the lines and wrote on the back: the lines are enough. Red: you gave the wrong official word', nodes, edges: said && said.x >= 0 ? [{ a: K + cur, b: said.x, s: said.ok ? 4 as const : 3 as const }] : [] },
        { kind: 'bars', label: 'How many lines each official word stands in', v: w.often, names: w.off },
        { kind: 'cells', label: 'The old words so far, and what you said. Red: wrong', v: [...w.said].slice(-20).map(([i, t]: [number, any]) => `${w.old[i]}: ${w.off[t.x] ?? '?'}`), bad: [...w.said].slice(-20).flatMap(([, t]: [number, any], i: number) => t.ok ? [] : [i]) },
      ];
    },
    hints: ['Look what you answer from the second wave on. You choose the official word that stands beside the old word most often. But a keeper who writes the old word has no reason to write the official one next to it.', 'Cover the old word with your thumb and read only the rest of its lines: bell, lantern, slow, harbour, lost. You know what it means now. How did you know, and could a program do the same?', 'For each word, count which words stand in the same lines. Two words that mean the same keep the same company. When you compare two such counts, look at the second panel first: some words stand in many times more lines than others. A big count shares a lot with everybody. Only the shape should matter, not the size. And read the lines once, not once for each question.', 'company = {}     # word -> {other word: how often together}\nfor line in LINES:\n    ...\n\ndef alike(word, official):\n    a, b = company[word], company[official]\n    both = sum(n * b.get(other, 0) for other, n in a.items())\n    return both / ...     # what takes the size of a and b out?'],
    card: { name: 'Word vectors and cosine similarity', plain: 'A word is known by the company it keeps. Write that company as a long row of numbers, and two words with the same meaning point in the same direction. Cosine similarity compares directions: multiply the rows together, add up, and divide by both lengths.', work: 'Search by meaning, recommendations, finding double support tickets, and the retrieval step in front of a language model. Here you use the raw counts. Real systems press them into a few hundred numbers, called embeddings, learned by a model. With raw counts one also gives less weight to very common words, for example with TF-IDF or PMI, because words like "the" stand beside everything.', practise: 'Take any long text file, count neighbours in a window of four words, and print the five nearest words to one you choose. Then do the same with a ready embedding model and compare', say: 'Your search by meaning always returns the same three long documents, whatever people ask. What could be wrong with how you compare?', twist: 'Hot and cold also keep the same company: bath, weather, water, hands. What will this method say about them, and what does that mean for a search that must know the difference between "allowed" and "not allowed"?' },
    found: ['A woman of ninety hears one of the words read aloud and laughs. Her grandmother used to say it at the window. Your list had it right.', 'In the last box lies the map you have been looking at all night. In the corner is a small mark, a lamp with two flames. Agnes turns it over twice. "That is not one of the keepers," she says. "Probably."'],
  },
  {
    id: 'which-word-matters', place: 'network', storm: .4, words: ['Understood', 'Wrong or late', 'On the wire'],
    title: 'Which word matters', job: 'Find what "it" is about', need: [.8, .85, .95], sizes: ['12 short telegrams', '50 telegrams, longer rows', '80 long telegrams, long rows'], par: 603200,
    brief: ['Telegrams come in from the hill stations, and they save words. "The lamp stands by the mill. It needs oil." The operator must know what "it" is, or the oil goes to the mill.', 'Years ago somebody gave every word three rows of numbers: word.asks is what the word looks for, word.offers is what it has to give, word.means is what it says. The fit of two words is asks of the one and offers of the other, multiplied number by number and added up. The old operator gave every word before "it" a share, and all shares together made 1. A better fit got a bigger share. How much bigger, she never wrote down. But OLD holds telegrams with the shares she gave. Print a few and find her rule. The rows are longer in the bigger offices, and she knew what to do about that.', 'Give each word before "it" or "they" the share she would give, and then mix their .means in those shares: that is what "it" means here. Words that come later do not count, because the writer had not written them yet. Sometimes it is one thing, sometimes two, sometimes mostly one and a little the other.'], calls: [...W, ['OLD', 'free', '12 old telegrams from an office of the same size, a list. Each has .words, .at and .shares: one number for each word before .at'], ['telegram.words', 'part of a telegram', 'A list of words. Each has .text, .thing (True for things such as a lamp), .asks, .offers and .means'], ['telegram.at', 'part of a telegram', 'The place of "it" or "they" in telegram.words'], ['word.asks, word.offers', 'part of a word', 'Long tuples, equally long. Their numbers lie around 0, mostly between -2 and 2. Reading costs 1 tick a number'], ['word.means', 'part of a word', 'A tuple of 8 numbers'], ['answer(telegram, shares, meaning)', '10 ticks', 'shares: one number for each word before telegram.at. meaning: 8 numbers. At most 10 parts in 100 may lie on the wrong word']],
    start: `# "it" is probably the last thing that was named.
while is_open():
    wait()
    telegram = take()
    before = telegram.words[:telegram.at]
    last = max(i for i, word in enumerate(before) if word.thing)
    shares = [0] * len(before)
    shares[last] = 1
    answer(telegram, shares, before[last].means)
`,
    setup(r, w) {
      const BOOK = 12, N = [12, 50, 80][w] + BOOK, D = [36, 64, 100][w], P = [1, 3, 5][w], idle = new Map<string, Tuple>(), wires = new Map<Letter, Wire>(), list: Wire[] = [], old: Host[] = []; let first: Wire | null = null; let t = [10000, 50000, 120000][w];
      const noise = () => Array.from({ length: D }, () => dp(gauss(r))), unit = () => { const a = noise(), k = Math.sqrt(D / dot(a, a)); return a.map(x => x * k) }, tag = (text: string, thing = false, offers = noise()): Word => ({ text, thing, asks: [], offers, means: Array.from({ length: 8 }, () => dp(gauss(r))) });
      for (let n = 0; n < N; n++) {
        const past = n < BOOK, pool = shuffle(NEEDS.slice(), r.rnd).slice(0, P * 2 + 2), topic = pool.map(unit), words: Word[] = [], thing = (i: number) => tag(pool[i][0], true, topic[i].map(x => dp(x + gauss(r) * .12)));
        for (let c = 0; c < P; c++) { if (c) words.push(tag('and')); words.push(tag('the'), thing(c * 2), tag(pick(r, ['stands', 'is', 'waits'])), tag(pick(r, ['by', 'near', 'behind', 'under'])), tag('the'), thing(c * 2 + 1)) } words.push(tag('.'));
        const form = past ? n % 3 : w ? Math.floor(r.rnd() * 3) : 0, a = past || w ? Math.floor(r.rnd() * P * 2) : 1, b = (a + 1 + Math.floor(r.rnd() * (P * 2 - 1))) % (P * 2), ahead = form === 2 ? .5 + 2.2 * r.rnd() : 2.4 * r.rnd() - 1.2, lean = Math.atan2(1, 1) - ahead / Math.sqrt(2 * D), ca = Math.cos(lean), cb = Math.sin(lean), at = words.length;
        words.push({ ...tag(form === 1 ? 'they' : 'it'), asks: topic[a].map((x, i) => dp(form ? ca * x + cb * topic[b][i] : x)) }, tag(form === 1 ? 'need' : 'needs'), tag(pool[a][1])); if (form) words.push(tag(form === 1 ? 'and' : 'or perhaps'), tag(pool[b][1]));
        for (let c = 0; c < (w ? 2 : 0); c++) words.push(tag('and'), tag('the'), thing(r.rnd() < .5 ? a : P * 2 + c), tag('is'), tag(pick(r, ['wet', 'cold', 'old', 'far'])));
        const right = shareOut(words, at), wire: Wire = { words, at, right, blend: Array.from({ length: 8 }, (_, i) => right.reduce((s, p, j) => s + p * words[j].means[i], 0)), said: [], s: 0 }, body = { at, words: new List(words.map(x => new Host('word', { text: x.text, thing: x.thing, asks: x.asks.length ? row(x.asks) : idle.get(x.text) ?? idle.set(x.text, row(noise())).get(x.text)!, offers: row(x.offers), means: row(x.means) }))) };
        if (past) { first ??= wire; old.push(new Host('old telegram', { ...body, shares: row(right.map(x => dp(x, 5))) })); continue } list.push(wire);
        const l = r.letter(t, t + [4000, 60000, 120000][w], n % 40, body, 'telegram'); wires.set(l, wire); t += 1 + gap(r, [3000, 9000, 20000][w]);
      }
      Object.assign(r.world, { wires, list, old: new List(old), first, cur: null, D }); r.dawn = t + [6000, 70000, 130000][w];
    },
    consts: r => ({ OLD: r.world.old }),
    api: r => ({
      answer: (vm, [h, s, m]) => {
        const l = r.held(h, 'answer'), wire: Wire = r.world.wires.get(l), n = wire.at, shares = nums(s, 'the shares', n), meaning = nums(m, 'the meaning', 8), sum = shares.reduce((a, b) => a + b, 0), id = l.h.at.id; r.spend(10);
        if (shares.some(x => x < 0)) raise('ValueError', 'a share cannot be below 0'); if (Math.abs(sum - 1) > .01) raise('ValueError', `the shares must add up to 1, but these add up to ${dp(sum, 3)}`);
        const off = shares.reduce((a, x, i) => a + Math.abs(x - wire.right[i]), 0) / 2, mix = meaning.every((x, i) => Math.abs(x - shares.reduce((a, p, j) => a + p * wire.words[j].means[i], 0)) < .02); wire.said = shares; r.world.cur = wire; wire.s = off < .1 && mix ? 4 : 3;
        if (wire.s === 4) r.deliver(l, l.road); else { let j = 0; shares.forEach((x, i) => { if (Math.abs(x - wire.right[i]) > Math.abs(shares[j] - wire.right[j])) j = i }); l.state = 'gone'; r.lost++; r.emit('lost', { road: l.road }); r.blame(off < .1 ? `telegram ${id}: the shares are right, but the meaning is not their mix` : `telegram ${id}: '${wire.words[j].text}' got ${Math.round(shares[j] * 100)}% of '${wire.words[n].text}', but it should get ${Math.round(wire.right[j] * 100)}%`) } return null;
      },
    }),
    view: r => {
      const w = r.world, held = r.L.find(l => l.state === 'hand'), t: Wire = w.cur && !held ? w.cur : held ? w.wires.get(held) : w.list[0], done = t === w.cur, n = t.at, from = Math.max(0, n - 40), text = t.words.slice(from, from + 60).map(x => x.text), miss = done ? t.right.flatMap((p, i) => Math.abs(p - t.said[i]) > .05 ? [i] : []) : [], names = t.words.slice(0, n).map(x => x.text);
      return [
        { kind: 'cells', label: `The telegram. Bright: the word to understand. Dim: words that came later${done && miss.length ? '. Red: words with a wrong share' : ''}`, v: text, mark: [n - from], dim: text.flatMap((_, i) => i + from > n ? [i] : []), bad: miss.map(i => i - from) },
        { kind: 'bars', label: `The shares you gave for '${t.words[n].text}'`, v: done ? t.said.map(x => dp(x)) : names.map(() => 0), names, max: 1, bad: miss },
        w.cur ? { kind: 'bars', label: 'The shares the old operator would give', v: done ? t.right.map(x => dp(x)) : names.map(() => 0), names, max: 1 } : { kind: 'bars', label: `OLD[0]: the shares the old operator gave for '${w.first.words[w.first.at].text}'`, v: w.first.right.map((x: number) => dp(x)), names: w.first.words.slice(0, w.first.at).map((x: Word) => x.text), max: 1 },
      ];
    },
    hints: ['Read a red telegram aloud. "It" is often not the last thing that was named. You can tell from the words after it, and the numbers in .asks know it too. Compare .asks of "it" with .offers of each word before.', 'If one word takes everything, "they" goes wrong, because it points at two things. Look at the two lower panels: she gives 60 and 40, or 80 and 20, where you give 100 and 0. Take one old telegram and print the fit and the share of each word side by side. When a fit is 6 higher, does the share get a fixed amount more, or a fixed number of times more?', 'A fixed number of times more: that is math.exp(fit / step), divided by the sum of all of them. In the first office the step is 6. Measure it again where the rows are longer: 8, then 10. The rows have 36, 64 and 100 numbers. A long sum of random numbers wanders away from 0 by about the square root of how many you add. So her step is the size of plain luck.', 'before = telegram.words[:telegram.at]\nasks = telegram.words[telegram.at].asks\npoints = [... / ... for word in before]    # the fit, counted in her steps\nweight = [math.exp(p) for p in points]\nshares = [w / sum(weight) for w in weight]   # add it up once, not every time\nmeaning = [sum(...) for i in range(8)]\nanswer(telegram, shares, meaning)'],
    card: { name: 'Scaled dot-product attention', plain: 'Each word asks, every earlier word offers. The better the fit, the bigger the share, and softmax turns the fits into shares that add up to 1. The result is a mix of what the words say. Dividing by the square root of the row length keeps long rows from giving everything to one word.', work: 'This is the heart of every transformer, and so of every large language model: softmax(Q K^T / sqrt(d)) V. Asks, offers and means are called query, key and value. Looking only at earlier words is called a causal mask. In the game the rows were made to fit the story. In a real model they are learned, every word does this at the same time, and many times side by side with different rows, called heads.', practise: 'Write it for a whole sentence at once with numpy, five lines, and compare the result with torch.nn.functional.scaled_dot_product_attention', say: 'What goes wrong in training if you leave out the square root? Think of what the slope of softmax is when one share is almost 1.', twist: 'Every word looks at every word before it. What happens to the work when a text gets ten times longer? And math.exp(1000) stops with an OverflowError. How do you compute the same shares without it? Try taking the biggest number away from all of them first.' },
    found: ['The oil goes to the lamp. On the far hill a light comes on, burns low, and then burns well.', 'Agnes reads the three rows of the word "it" and shakes her head. "So it means nothing by itself," she says. "It only knows whom to ask. I have had colleagues like that."'],
  },
  {
    id: 'changed-weather', place: 'ridge', storm: .8, boss: true, words: ['Told right', 'Wrong or late', 'Days to come'],
    title: 'Changed weather', job: 'Keep telling tomorrow\'s rain when the world changes', need: [.9, .85, .72], sizes: ['40 days', '260 days, the weather turns', '900 days, it turns again and again'], par: 191766,
    brief: ['For forty years the weather house has told the valley how much rain will fall. Tonight is the last examination: a long row of days, one after the other. For each day you give a number, before the day is over. It counts if it is within 2.5 mm.', 'The world does not stand still. The river has been moved, a forest was cut and grew again, and once somebody read the clouds in feet for a while instead of metres. When something changes, your weights are suddenly wrong. What has changed on this hill has often changed back. And now and then come three strange days that follow no rule at all.', 'How much rain fell is only known three days later. The house then also completes the page of that day in the book. fit(days, fields) finds the best weights for you, by the smallest squared error, but it takes time, and the days do not wait. A day is 800 ticks long.'], calls: [['is_open()', 'free', 'True while there are days left'], ['next_day()', '1 tick', 'Sleep until the next morning and get the day: .id and one number for each name in FIELDS. day.rain is None until it is known'], ['guess(day, mm)', '10 ticks', 'Say how much rain will fall today. Once for each day'], ['learned()', '1 tick a day', 'The list of days whose page was completed since you last asked. Now day.rain is there'], ['fit(days, fields)', '60 ticks a day', 'The weights for these fields, and at the end the base. The guess is the sum of weight * number, plus the base. Needs more days than fields. Example: fit(BOOK, [\'needle\', \'wool\'])'], ['BOOK', 'free', '120 complete pages from before tonight, a list of days'], ['FIELDS', 'free', 'The names of the numbers on a page tonight, such as needle, air, wool, wind, cloud. From the second wave on also mud: how deep the mud on the yard plate is'], ['getattr(day, name)', 'part of Python, 1 tick', 'Read a number by its name. day.wool also works, and is free']],
    start: `# Learns once from the old book, and trusts that for ever.
weights = fit(BOOK, FIELDS)

def rain_for(day):
    return sum(w * getattr(day, f) for w, f in zip(weights, FIELDS)) + weights[-1]

while is_open():
    day = next_day()
    guess(day, rain_for(day))
`,
    setup(r, w) {
      const eff: number[][] = [], NEAR = 2.5, DAY = 800, PREP = 9000, N = [40, 260, 900][w]; while (eff.length < 3) { const a = Array.from({ length: 5 }, () => gauss(r)), k = 5.5 / Math.hypot(...a), e = a.map(x => x * k); if (e.every(x => Math.abs(x) > .8) && eff.every(o => Math.hypot(...o.map((x, i) => x - e[i])) > 6)) eff.push(e) }
      const plan: [number, boolean][] = w === 0 ? [[0, false]] : w === 1 ? [[0, false], [1, false], [0, false]] : 'A B A Bf B C A C B Bf B A C A B C A Bf C A B'.split(' ').map((x): [number, boolean] => ['ABC'.indexOf(x[0]), x.length > 1]), k = N / plan.length, turns = plan.map((_, i) => i ? Math.round(k * (i + (r.rnd() - .5) * .3)) : 0), odd = new Set<number>(); for (let i = 0; i < [0, 1, 10][w]; i++) { const at = Math.round(turns[1 + i * 2 % (plan.length - 1)] - k * (.35 + r.rnd() * .2)); for (let j = 0; j < 3; j++) odd.add(at + j) }
      let last = 40; const make = (e: number[], feet: boolean, strange: boolean, id: number | null): Morning => { const z = USUAL.map(() => gauss(r)), rain = dp(20 + dot(z, e) + gauss(r) * .6 + (strange ? (r.rnd() < .5 ? -1 : 1) * (7 + r.rnd() * 6) : 0), 1), m = z.map((x, i) => USUAL[i][0] + USUAL[i][1] * x), mud = dp(5 + 2 * rain + gauss(r) * .4, 1); const morning = id === null ? mud : last, h = new Host('day', { id, needle: new Flt(dp(m[0], 1)), air: new Flt(dp(m[1], 1)), wool: new Flt(dp(m[2])), wind: new Flt(dp(m[3], 1)), cloud: Math.round(m[4] * (feet ? 3.281 : 1)), ...(w ? { mud: new Flt(morning) } : {}), rain: id === null ? new Flt(rain) : null }); last = mud; return { h, rain, mud, morning, guess: null, s: 0 } };
      const book = Array.from({ length: 120 }, () => make(eff[0], false, false, null)), days = Array.from({ length: N }, (_, i) => { let p = plan.length - 1; while (turns[p] > i) p--; return make(eff[plan[p][0]], plan[p][1], odd.has(i), i + 1) });
      r.total = N; r.dawn = PREP + (N + 6) * DAY; r.world = { DAY, PREP, NEAR, book, days, i: -1, told: 0, fits: [] as number[], fields: FIELD.slice(0, w ? 6 : 5), byHost: new Map([...book, ...days].map(d => [d.h, d])), turns, w };
    },
    consts: r => ({ BOOK: new List(r.world.book.map((d: Morning) => d.h)), FIELDS: new Tuple(r.world.fields) }),
    api: r => {
      const w = () => r.world, miss = (d: Morning, why: string) => { d.s = 3; r.lost++; r.blame(why); r.emit('lost', { road: (d.h.at.id as number) % 40 }) };
      return {
        is_open: () => r.left > 0,
        next_day: vm => { const d: Morning | undefined = w().days[w().i]; if (d && !d.s) miss(d, `day ${w().i + 1} got no guess at all`); if (r.left <= 0 || w().i + 1 >= w().days.length) return null; r.spend(1); const t = w().PREP + ++w().i * w().DAY - vm.now; if (t > 0) { r.waited += t; vm.sleep(t) } r.emit('arrive', { id: w().i + 1 }); return w().days[w().i].h },
        learned: () => { const out: Host[] = []; while (w().told < w().i - 2) { const d: Morning = w().days[w().told++]; d.h.at.rain = new Flt(d.rain); if (w().w) d.h.at.mud = new Flt(d.mud); out.push(d.h) } r.spend(Math.max(1, out.length)); return new List(out) },
        guess: (vm, [h, x]) => {
          const d: Morning = w().byHost.get(h) ?? raise('TypeError', `guess() needs a day from next_day(), not ${typeName(h ?? null)}`), mm = num(x ?? undefined, 'the rain'); if (d !== w().days[w().i]) raise('ValueError', 'that day is over. You can only guess for the day that next_day() gave you last'); if (d.s) raise('ValueError', `you already gave a guess for day ${h.at.id}`); r.spend(10); d.guess = mm;
          const late = vm.now - w().PREP - (w().i + 1) * w().DAY; if (!(Math.abs(mm - d.rain) <= w().NEAR)) miss(d, `day ${h.at.id}: the guess was ${dp(mm, 1)} mm, but ${d.rain} mm fell`); else if (late > 0) { d.s = 3; r.late++; r.blame(`the guess for day ${h.at.id} came ${late} ticks after the day was over`); r.emit('send', { road: h.at.id % 40, late: true }) } else { d.s = 4; r.good++; r.emit('send', { road: h.at.id % 40, late: false }) } return null;
        },
        fit: (_v, [ds, fs]) => {
          if (!(ds instanceof List || ds instanceof Tuple)) raise('TypeError', `fit() needs a list of days, not ${typeName(ds ?? null)}`); if (!(fs instanceof List || fs instanceof Tuple)) raise('TypeError', "fit() needs a list of field names, such as ['needle', 'wool']"); const names: string[] = fs.a; for (const n of names) if (!w().fields.includes(n)) raise('ValueError', `there is no field ${r.vm.repr(n).slice(0, 40)}. FIELDS shows the names`); if (!names.length || new Set(names).size < names.length) raise('ValueError', 'fit() needs at least one field, and each only once');
          const days: Host[] = ds.a; for (const d of days) { if (!w().byHost.has(d)) raise('TypeError', `fit() needs days, but there is ${typeName(d)} in the list`); if (d.at.rain === null) raise('ValueError', `nobody knows yet how much rain fell on day ${d.at.id}. Use the days from learned()`) } if (days.length < names.length + 1) raise('ValueError', `fit() needs at least ${names.length + 1} days for ${names.length} field${names.length === 1 ? '' : 's'}, not ${days.length}`);
          r.spend(60 * days.length); const f = leastSquares(days.map(d => names.map(n => js(d.at[n]))), days.map(d => js(d.at.rain))); w().fits.push(w().i); r.emit('heat', { n: Math.min(1, days.length / 200) }); return new List(f.map(x => new Flt(x)));
        },
      };
    },
    view: r => {
      const w = r.world, i: number = w.i, days: Morning[] = w.days, a = Math.max(0, i - 59), part = days.slice(a, i + 1).filter(d => d.s), wide = days.length > 300 ? 60 : 40, seen = days.slice(Math.max(0, w.told - 8), w.told), out: Panel[] = [
        { kind: 'line', label: 'The last days: the rain that fell, and your guess', v: part.map(d => d.rain), v2: part.map(d => d.guess === null ? 0 : Math.max(0, Math.min(45, dp(d.guess, 1)))), max: 45 },
        { kind: 'grid', label: `Every day so far, ${wide} in a line. Green: right. Red: wrong or late`, w: wide, v: days.map((d, j) => d.s || (j === i ? 2 : 0)) },
      ];
      if (w.w) out.push({ kind: 'cells', label: 'The mud number on the last completed pages: in the morning | in the book now', v: seen.map(d => `${d.morning} | ${d.mud}`) }); return out;
    },
    hints: ['The second panel tells you which trouble you have. Red everywhere from the first day: something was good in the book and is not good in real life. Red from one day on: the world has changed.', 'Take the last sixty pages of the book away, fit on the rest, and test on the sixty. With mud the test is almost perfect. Then real days come and it fails. Print one day in the morning, and print the same day again when learned() gives it back. Which number was not yet true in the morning?', 'For changes: keep watching the last four or five known days. If the weights in use miss most of them, something happened. First try all the older weights you still have, because old weather comes back, and trying is much cheaper than learning. Only if none fits, collect new days, learn from them, and test the result on days it did not learn from before you trust it. Three strange days must not become your new rule.', 'old = [fit(...)]      # every good set of weights, kept for ever\nnow = old[0]\nseen = []\nwhile is_open():\n    day = next_day()\n    guess(day, says(now, day))     # first the guess, then the long work\n    seen += learned()\n    last = seen[-4:]\n    # misses(now, last) too many?\n    #   the best of old fits last well: go back to it\n    #   none fits: wait for about 12 days of the new weather,\n    #   fit on all but the last 3, test on the last 3, then keep it'],
    card: { name: 'Leakage, drift, retraining and rollback', plain: 'A model can look perfect because a field in the training data already knows the answer. That is leakage. A good model can turn bad because the world moves. That is drift. So watch the live error, test new weights on days they have not seen, and keep the old versions so that you can go back in a minute.', work: 'Fraud, prices, demand and ranking models all live like this. A model registry keeps the versions, a monitor compares guesses with late truths, and a new model must beat the old one on recent data before it takes over. A feature store saves the value a field had at the moment of the guess, just to stop leakage. A wrong unit from another team, like the feet, is one of the most common causes, and there the best repair is to fix the data, not the model. Here fit() is a plain least squares line, the same mathematics as in a spreadsheet.', practise: 'Take any table with dates. Split by time, not at random, train on the first part and test on the last. Then add one column that is only filled in later and watch the test lie to you', say: 'Your new model is 99 percent right in the test and much worse in production. Name three causes, and what you would look at first for each.', twist: 'Here the truth comes after three days. For a loan it comes after three years. What could you watch in the meantime? Think of the numbers that go in, not only the ones that come out. On this hill there is even one honest early sign: what does the mud of this morning know about the rain of yesterday?' },
    found: ['The last day is over. The valley hangs its washing out, and it stays dry, as you said.', 'Agnes Thorne takes down the glass over the door and looks at your red days one by one. "Forty years I was afraid of these," she says. "You simply went on." She gives you the key to the weather house. She says you will probably lose it, and she means one in five.', 'Behind the glass is a small mark, a lamp with two flames, and one line in a small careful hand: "The needle was right all week. I read it, and I said nothing, because nobody had asked me. Read it aloud."'],
  },
];
