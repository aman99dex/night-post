import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Run } from '../run.ts';
import { NAMES, shuffle, num, method, W, Flt, Host } from '../kit.ts';

const gauss = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const whole = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const sum = (a: number[]) => { let s = 0; for (const x of a) s += x; return s };
const mean = (a: number[]) => sum(a) / (a.length || 1);
const dev = (a: number[]) => { const m = mean(a); return Math.sqrt(sum(a.map(x => (x - m) ** 2)) / Math.max(1, a.length - 1)) };
/** A number from the player that can be used: not text, not nan, not endless. */
const real = (x: Val, what: string): number => { if (x === null) raise('TypeError', `${what} is None. Did a return go missing?`); const v = num(x, what); if (!(Math.abs(v) < 1e12)) raise('ValueError', `${what} is far too big`); return v };
const items = (x: Val, what: string, n: number): number[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${what} must be a list of ${n} numbers, not ${typeName(x ?? null)}`); if (x.a.length !== n) raise('ValueError', `${what} must have ${n} numbers, but it has ${x.a.length}`); return x.a.map((v: Val, i: number) => real(v, `number ${i} of ${what}`)) };

// ---- the right to buy ----
/** gaps: how many moves pass between two chances to trade. ups: the hidden moves. pot and worth: the history for the board. */
type Paper = { h: Host; goods: string; buy: boolean; strike: number; S: number; S0: number; left: number; u: number; d: number; ups: boolean[]; gaps: number[]; streets: { k: number; n: number }[]; asked: number; fair: number; pot: number[]; worth: number[]; said: string; bad: boolean };
/** What a paper costs to build: walk back from the end, and give each fork the weight that makes the goods themselves cost what they cost. */
const fair = (S: number, k: number, n: number, u: number, d: number, buy: boolean) => { const q = (1 - d) / (u - d), v = Array.from({ length: n + 1 }, (_, i) => Math.max(0, (S * u ** i * d ** (n - i) - k) * (buy ? 1 : -1))); for (let m = n; m > 0; m--) for (let i = 0; i < m; i++) v[i] = (1 - q) * v[i] + q * v[i + 1]; return v[0] };
const show = (p: Paper) => { const a = p.h.at, s = p.streets[0]; a.price = new Flt(p.S); a.moves = p.left; a.gap = p.gaps[0] ?? 0; a.street = s ? new Host('street paper', { strike: new Flt(s.k), moves: s.n, price: new Flt(fair(p.S, s.k, s.n, p.u, p.d, true)) }) : null };

// ---- a million nights ----
const DICE = 8, FACES = 20, TOP = DICE * (FACES - 1);
/** The chance of each sum of the eight dice. */
const CHANCE = (() => { let c = [1]; for (let i = 0; i < DICE; i++) { const n = Array(c.length + FACES - 1).fill(0); c.forEach((x, s) => { for (let f = 0; f < FACES; f++) n[s + f] += x / FACES }); c = n } return c })();
const SPREAD = Math.sqrt(sum(CHANCE.map((c, s) => c * (s - TOP / 2) ** 2)));
const over = (f: (x: number) => number) => sum(CHANCE.map((c, s) => c * f((s - TOP / 2) / SPREAD)));
type Bet = { pay: (x: number) => number; cousin: ((x: number) => number) | null; truth: number; within: number; dots: [number, number][]; last: number; avg: number[]; n: number; total: number; every: number };

// ---- eggs and baskets ----
/** Solves a system of equations. */
const solve = (A: number[][], b: number[]) => { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;[M[i], M[p]] = [M[p], M[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j] } } return M.map((r, i) => r[n] / r[i]) };
const shake = (w: number[], C: number[][]) => Math.sqrt(Math.max(0, sum(w.map((a, i) => a * sum(C[i].map((c, j) => c * w[j]))))));
/** order: the boats sorted by fleet, for the board. C: how they really move together. */
type Harbour = { rows: number[][]; C: number[][]; S: number[][]; order: number[]; best: number };

// ---- the dice house ----
const DAYS = 250, FEE = .2, SHOPS = 40;
type Kind = 'dawn' | 'shut' | 'fee' | 'many' | 'storm' | 'old' | 'true';
type System = { h: Host; kind: Kind; ok: boolean; moves: Map<number, number>; shut: Set<number>; names: string[]; claim: number[]; year: number[]; tried: number | null; short: string; long: string };
const WHY: Record<Kind, string> = { dawn: 'seen too early', shut: 'closed shops', fee: 'the fee', many: 'many tries', storm: 'one big day', old: 'old days only', true: 'was good' };
/** Why a good system was good, for somebody who sent it away. */
const GOOD: Record<string, [string, string]> = {
  dusk: ['simply good', 'Its trades won more than they cost'], small: ['few tries', 'They had tried only one to three systems, so a good score is not one lucky pick among many'],
  late: ['the next day', 'It looks bad on the day of the decision, but it never owned the papers on that day. It wins on the day after'], fallen: ['closed shops', 'It won most in shops that have closed since then, and the book of today does not show them'],
  strong: ['beyond luck', 'They had tried very many systems, but this one is far better than the best lucky one would be'], pair: ['by the day', 'Each day it bets on one shop and against another. One trade alone shakes a lot, a whole day does not'], clean: ['new days', 'After the day on which they chose it, it went on winning'],
};
/** The best of n lucky scores, at a given place among all such bests. */
const bestOf = (n: number, place: number) => { const want = 1 - place ** (1 / n); let lo = -2, hi = 8; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (tail(m) > want) lo = m; else hi = m } return lo };
/** The share of a bell curve above x (Zelen and Severo). */
const tail = (x: number): number => { if (x < 0) return 1 - tail(-x); const t = 1 / (1 + .2316419 * x); return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))) };
const shift = (rows: number[][], z: number) => { const y = rows.map(x => mean(x) - FEE), by = z * dev(y) / Math.sqrt(y.length) - mean(y); for (const x of rows) for (let j = 0; j < x.length; j++) x[j] += by };
/** One visitor. Every trade earns side * move on the day after it was decided. The rows are moved up or down so that the honest score is exactly what this kind needs. */
const visitor = (r: Run, id: number, kind: Kind, flavour: string): System => {
  // Some good systems also make many trades that move together, so the number of trades alone proves nothing.
  const ok = kind === 'true', many = kind === 'storm' || flavour === 'small' && r.rnd() < .5, perDay = many ? 14 : flavour === 'pair' ? 2 : whole(r, 2, 3), active = many ? whole(r, 30, 40) : flavour === 'pair' ? whole(r, 90, 120) : kind === 'fee' ? whole(r, 90, 110) : whole(r, 80, 110);
  const names = shuffle(NAMES.slice(), r.rnd).slice(0, SHOPS), half = () => shuffle(Array.from({ length: SHOPS / 2 }, (_, i) => i * 2), r.rnd).slice(0, 4), shut = new Set([...half(), ...half().map(x => x + 1)]), days = shuffle(Array.from({ length: DAYS - 2 }, (_, i) => i), r.rnd).slice(0, active).sort((a, b) => a - b), cuts = kind === 'old' || flavour === 'clean', found = cuts ? days[Math.floor(active * between(r, .42, .5))] : DAYS;
  const noise = kind === 'fee' ? 1 : 1.8, rows = days.map(() => { const c = gauss(r) * (many ? 2 : flavour === 'pair' ? 4 : 0); return Array.from({ length: perDay }, (_, j) => (flavour === 'pair' && j ? -c : c) + gauss(r) * noise) });
  // A shop has the same parity as the days on which it is traded, so the day of a trade never counts as the day after another one.
  const shops = days.map(d => { const own = Array.from({ length: SHOPS / 2 }, (_, i) => i * 2 + d % 2), dead = own.filter(x => shut.has(x)), alive = own.filter(x => !shut.has(x)); const deadly = (kind === 'shut' || flavour === 'fallen') && r.rnd() < .4; const a = shuffle(alive, r.rnd); if (dead.length && (deadly || (kind !== 'shut' && flavour !== 'fallen' && r.rnd() < .06))) a[0] = pick(r, dead); return a.slice(0, perDay) });
  if (kind === 'shut' || flavour === 'fallen') rows.forEach((x, i) => { if (shut.has(shops[i][0])) x[0] += kind === 'shut' ? -8 : 8 });
  const tried = cuts ? null : kind === 'many' ? Math.round(10 ** between(r, 3.4, 4.8)) : flavour === 'strong' ? Math.round(10 ** between(r, 3.2, 4.6)) : whole(r, 1, 3);
  const z = kind === 'many' ? bestOf(tried!, between(r, .12, .6)) : kind === 'storm' ? between(r, 1.1, 1.5) : !ok ? between(r, -1, .8) : flavour === 'strong' ? Math.sqrt(2 * Math.log(tried!)) + between(r, 1.7, 2.5) : between(r, 3.2, flavour === 'small' ? 3.8 : 4.8);
  if (cuts) { const k = days.findIndex(d => d >= found); shift(rows.slice(0, k), between(r, 4.5, 6)); shift(rows.slice(k), z) } else shift(rows, z);
  const moves = new Map<number, number>(), trades: Host[] = [], side: number[][] = days.map((_, i) => rows[i].map((_, j) => flavour === 'pair' ? (j ? -1 : 1) : shut.has(shops[i][j]) ? (kind === 'shut' ? 1 : flavour === 'fallen' ? -1 : pick(r, [1, -1])) : r.rnd() < .7 ? 1 : -1)), same: number[][] = [];
  days.forEach((d, i) => { same.push([]); rows[i].forEach((x, j) => { const s = side[i][j], g = shops[i][j], t = kind === 'dawn' ? 1.5 + gauss(r) * 1.6 : flavour === 'late' ? -1.3 + gauss(r) * 1.6 : flavour === 'dusk' ? (ok ? 1 : -1) * .8 + gauss(r) * 1.5 : gauss(r) * 1.6 + (ok ? .3 : kind === 'many' ? .5 : .6); moves.set(g * 1000 + d, dp(s * t, 3)); moves.set(g * 1000 + d + 1, dp(s * x, 3)); same[i].push(t); trades.push(new Host('trade', { day: d, shop: names[g], side: s })) }) });
  const daily = rows.map((x, i) => mean(kind === 'dawn' ? same[i] : kind === 'shut' ? (a => a.length ? a : [0])(x.filter((_, j) => !shut.has(shops[i][j]))) : x)), thin = (a: number[]) => { let c = 0; const all = a.map(x => c += x); return Array.from({ length: 50 }, (_, i) => dp(all[Math.min(all.length - 1, Math.floor((i + 1) * all.length / 50) - 1)] ?? 0)) };
  const y = rows.map(x => mean(x) - FEE), edge = ok ? mean(y) * between(r, .6, .85) : -FEE - between(r, 0, .1), wild = y.map(() => gauss(r) * dev(y)), off = mean(wild);
  return { h: new Host('system', { id, trades: new List(trades), tried, chosen: found }), kind, ok, moves, shut, names, claim: thin(daily), year: thin(wild.map(x => x - off + edge)), tried, short: ok ? 'good: ' + GOOD[flavour][0] : 'bad: ' + WHY[kind], long: ok ? GOOD[flavour][1] : '' };
};

/** How many times the shake of the calmest split is still good. */
const LIMIT = 1.5;
const LONG: Record<Kind, (s: System) => string> = {
  dawn: () => 'It buys in the evening, but its record counts the move of the day that was already over',
  shut: () => 'Its record leaves out the shops that have closed since then, and there it lost most',
  fee: () => `Each trade won a little less than the fee of ${FEE}`,
  many: s => `They had tried ${s.tried!.toLocaleString('en')} systems and showed you the best one. One of so many always looks this good`,
  storm: () => 'Its many trades of one day all moved together. It won a few big days, not hundreds of trades',
  old: s => `It was chosen on day ${s.h.at.chosen}, because it looked good before. After that day it was worth nothing`,
  true: () => '',
};

export const quantB: Night[] = [
  {
    id: 'the-right-to-buy', place: 'network', storm: .3, words: ['Built right', 'Wrong price or pot', 'Still to sell'],
    title: 'The right to buy', job: 'Sell a promise for what it costs to keep', need: [.7, .9, .88], sizes: ['10 papers, only the price', '16 papers, up to 16 moves', '36 papers, up to 20 moves, days without trade'], par: 299485,
    brief: ['In the front hall of the dice house Delphine sells papers about goods. A paper is a right and never a duty: to buy one barrel of salt at 100 coins when its moves are over, or to sell one at 100. If that is worth nothing at the end, the owner throws the paper away.', 'The goods move in steps. Each move multiplies the price by paper.up or by paper.down, with nothing in between. Write quote(paper): what Delphine should ask for it. If you are too dear, somebody else sells it cheaper. If you are too cheap, a stranger makes a sure profit from you.', 'After dusk you also look after the pot. It starts with the price you asked. hold(paper) says how many barrels the pot owns until the next trade. Below zero means borrowed barrels. When the paper ends, the pot must hold what the paper pays, to within 1 part in 100 of the first price of the goods. Too much is wrong too: that was luck.', 'In the rush there are days without trade. Then paper.gap is 2: two moves happen before you can act again. But a man in the street sells papers of his own, rights to buy the same goods. There hold(paper) may return two numbers, (barrels, street papers).'], calls: [
      ['quote(paper)', 'you write this', 'Return the price in coins. Asked once for each paper, before its first move'],
      ['hold(paper)', 'you write this', 'Called before every trade, from midnight on. Return the barrels to own until the next one, or (barrels, street papers). Parts of a barrel are allowed, and so is borrowing'],
      ['paper.kind, paper.strike', 'part of paper', '\'buy\' or \'sell\', and the price written on the paper. A right to buy pays price - strike at the end, a right to sell pays strike - price, and never less than 0'],
      ['paper.price, paper.moves', 'part of paper', 'What one barrel costs now, and how many moves are left'],
      ['paper.up, paper.down', 'part of paper', 'The two factors, such as 1.08 and 0.95'],
      ['paper.rises', 'part of paper', 'How often these goods go up, from 0 to 1. Delphine has counted it for years'],
      ['paper.gap', 'part of paper', 'How many moves happen before you can trade again: 1 or 2'],
      ['paper.street', 'part of paper', 'None, or a right to buy the same goods: .strike, .moves and .price. Its price is fair. You can hold parts of it, or owe it'],
    ],
    driver: 'while _more():\n    if _new():\n        _sell(quote(_paper()))\n    else:\n        _keep(hold(_paper()))\n',
    start: `# The price is what the paper pays on average, over every way the goods can move.
import math

def quote(paper):
    n = paper.moves
    total = 0
    for ups in range(n + 1):
        chance = math.comb(n, ups) * paper.rises ** ups * (1 - paper.rises) ** (n - ups)
        end = paper.price * paper.up ** ups * paper.down ** (n - ups)
        if paper.kind == 'buy':
            total += chance * max(0, end - paper.strike)
        else:
            total += chance * max(0, paper.strike - end)
    return total

def hold(paper):
    return 0
`,
    setup(r, w) {
      const N = [10, 16, 36][w], list: Paper[] = Array.from({ length: N }, (_, i) => {
        const u = dp(1 + between(r, .05, .1), 3), d = w ? dp(1 - between(r, .04, .08), 3) : dp(2 - u, 3), left = w ? whole(r, ...([[10, 16], [12, 20]] as [number, number][])[w - 1]) : i < 2 ? i + 1 : whole(r, 6, 12), S = dp(between(r, 40, 160)), strike = Math.round(S * between(r, .93, 1.08)), rises = w ? pick(r, [.3, .35, .62, .66, .7]) : .5;
        const gaps: number[] = []; for (let m = left; m;) { const g = w === 2 && m > 2 && r.rnd() < .5 ? 2 : 1; gaps.push(g); m -= g }
        const goods = pick(r, ['lamp oil', 'salt', 'tea', 'rope', 'amber', 'tar', 'wool', 'copper']), buy = r.rnd() < .55; let m = left;
        const p: Paper = { h: new Host('paper', { id: i + 1, goods, kind: buy ? 'buy' : 'sell', strike, price: null, moves: left, up: new Flt(u), down: new Flt(d), rises: new Flt(rises), gap: 1, street: null }), goods, buy, strike, S, S0: S, left, u, d, ups: Array.from({ length: left }, () => r.rnd() < rises), gaps, streets: w === 2 ? gaps.map(g => { const n = m + whole(r, 2, 6); m -= g; return { k: 0, n } }) : [], asked: 0, fair: fair(S, strike, left, u, d, buy), pot: [], worth: [], said: '', bad: false };
        // The street writes its paper near the price of the moment.
        let s = S, at = 0; p.streets.forEach((x, k) => { x.k = dp(s * between(r, .98, 1.02)); for (let j = 0; j < gaps[k]; j++) s *= p.ups[at++] ? u : d }); show(p); return p;
      });
      r.world = { w, list, i: 0, fresh: true, cur: list[0], done: [] as { t: string; bad: boolean }[] }; r.total = N; r.dawn = 6e7;
    },
    api: r => {
      const w = () => r.world, coins = (x: number) => x.toFixed(2);
      const close = (p: Paper, ok: boolean, t: string, why = '') => { p.said = t; p.bad = !ok; w().done.push({ t, bad: !ok }); w().i++; w().fresh = true; const road = p.h.at.id % 40; if (ok) { r.good++; r.emit('send', { road, late: false }) } else { r.lost++; r.blame(why); r.emit('lost', { road }) } };
      const name = (p: Paper) => `paper ${p.h.at.id}, the right to ${p.buy ? 'buy' : 'sell'} ${p.goods} at ${p.strike}`;
      return {
        _more: vm => { if (r.left <= 0) return false; r.waited += 300; vm.sleep(300); w().cur = w().list[w().i]; return true },
        _new: () => w().fresh, _paper: () => w().cur.h,
        _sell: (_v, [x]) => {
          const p: Paper = w().cur, q = real(x, 'the price from quote()'), slack = p.fair * .05 + p.S0 * .001; p.asked = q; p.pot = [q]; p.worth = [p.fair]; r.emit('arrive', { id: p.h.at.id });
          if (q > p.fair + slack) close(p, false, 'too dear', `${name(p)}: you asked ${coins(q)}. Somebody down the street built the same thing out of goods and coins for ${coins(p.fair)}, and sold it cheaper`);
          else if (q < p.fair - slack) close(p, false, 'too cheap', `${name(p)}: you asked only ${coins(q)}. A stranger bought it, built the opposite for ${coins(p.fair)}, and kept the difference without any risk`);
          else if (!w().w) close(p, true, 'sold'); else w().fresh = false; return null;
        },
        _keep: (_v, [x]) => {
          const p: Paper = w().cur, two = x instanceof Tuple || x instanceof List; if (two && x.a.length !== 2) raise('ValueError', `hold() must return one number, or two: barrels and street papers. It returned ${x.a.length}`); const st = p.streets[0];
          const h = real(two ? x.a[0] : x, 'the number of barrels from hold()'), k = two ? real(x.a[1], 'the number of street papers from hold()') : 0; if (k && !st) raise('ValueError', 'there is no street paper tonight: paper.street is None. Return only the barrels');
          const S = p.S, g = p.gaps.shift()!; for (let j = 0; j < g; j++) p.S *= p.ups[p.ups.length - p.left--] ? p.u : p.d; let pot = p.pot[p.pot.length - 1] + h * (p.S - S); if (st) { pot += k * (fair(p.S, st.k, st.n - g, p.u, p.d, true) - fair(S, st.k, st.n, p.u, p.d, true)); p.streets.shift() }
          p.pot.push(pot); p.worth.push(fair(p.S, p.strike, p.left, p.u, p.d, p.buy)); show(p); if (p.left) return null;
          const off = pot - p.worth[p.worth.length - 1], ok = Math.abs(off) <= p.S0 / 100; close(p, ok, ok ? 'even' : off < 0 ? `short ${dp(-off, 1)}` : `over ${dp(off, 1)}`, `${name(p)}: at the end the owner got ${coins(pot - off)}, but the pot held ${coins(pot)}. ${off < 0 ? 'Delphine paid the rest' : 'This time it was too much. That is luck, and luck turns'}`); return null;
        },
      };
    },
    view: r => {
      const w = r.world, p: Paper = w.cur, m = Math.min(7, p.left), g = p.gaps[0] ?? 0, from = Math.max(0, w.done.length - 16), last = w.done.slice(from);
      const nodes = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: i + 1 }, (_, k) => { const s = p.S * p.u ** k * p.d ** (i - k); return { x: m ? i / m : .5, y: m ? .5 - (2 * k - i) / (2 * m) : .5, name: i === 0 || i === m || i === g ? String(Math.round(s)) : undefined, s: (i === 0 ? 2 : i === g ? 4 : 1) as 1 | 2 | 4 } })).flat();
      const edges = Array.from({ length: m }, (_, i) => Array.from({ length: i + 1 }, (_, k) => { const a = i * (i + 1) / 2 + k, b = (i + 1) * (i + 2) / 2 + k; return [{ a, b, s: (i < g ? 4 : 0) as 0 | 4 }, { a, b: b + 1, s: (i < g ? 4 : 0) as 0 | 4 }] })).flat(2);
      return [
        { kind: 'graph', label: `Where ${p.goods} can go. Ring: the price now. Blue: where it can stand at your next trade`, nodes, edges },
        { kind: 'line', label: `Paper ${p.h.at.id}: right to ${p.buy ? 'buy' : 'sell'} at ${p.strike}. Line: your pot. Dashed: what the paper costs to build`, v: p.pot.map(x => dp(x)), v2: p.worth.map(x => dp(x)) },
        { kind: 'cells', label: 'The last papers. Red: a wrong price, or a pot that ended over or short', v: last.map((x: any) => x.t), bad: last.flatMap((x: any, i: number) => x.bad ? [i] : []) },
      ];
    },
    hints: ['Print paper.rises next to the price you asked and look at the lowest panel. Goods that rise often make a right to buy too dear, and goods that fall often make it too cheap. Somebody sells the same paper without caring how often the goods rise. How?', 'Take a paper with one move left. Salt costs 100 and goes to 110 or to 95. The right to buy at 100 pays 10 or 0. Can you own some part of a barrel and owe some coins, so that you have 10 in the first case and 0 in the second? What did this cost you? Did you need to know which way is more likely?', 'The difference of the two payments, divided by the difference of the two prices, is the part of the barrel. That also gives the price of a paper with one move. A paper with two moves becomes one of two papers with one move, so walk back from the end. With a gap of 2 there are three places, and barrels alone lie on a straight line. Only another paper has a bend.', 'def worth(price, strike, moves, up, down, kind):\n    q = ...   # the weight that makes the goods themselves worth their own price:\n              # q * up + (1 - q) * down == 1\n    row = [...]   # what the paper pays at each end\n    while len(row) > 1:\n        row = [(1 - q) * low + q * high for low, high in zip(row, row[1:])]\n    return row[0]\n\ndef hold(paper):\n    # one move: (worth above - worth below) / (price above - price below)\n    # two moves: do that for the lower half and for the upper half.\n    # The two slopes differ by the bend. How many street papers have the same bend?\n    # Then take their slope away from the barrels.'],
    card: { name: 'Option pricing by replication: binomial tree, delta and gamma', plain: 'A right is worth what it costs to build it from goods and coins. How often the goods rise does not matter, because the same pot is right on both roads. The number of barrels is called delta. How fast delta changes is called gamma, and only another option can cancel it.', work: 'Every option desk works like this. With more and smaller moves the tree becomes the Black-Scholes formula, and q is called the risk-neutral probability. What we left out: fees, the gap between buying and selling price, interest, sudden jumps, and above all that nobody knows the real up and down. A desk has to estimate that spread, the volatility, and lives from being a little better at it. This is a simulation and no advice.', practise: 'In real Python, price a right to buy with price 100, strike 100, one year, no interest and a volatility of 0.2. Do it with a tree of 500 moves (up = exp(0.2 * sqrt(1/500)), down = 1 / up) and with the Black-Scholes formula and math.erf. Both give about 7.97', say: 'Two shares cost the same and swing equally wide, but one of them rises on more days. Which right to buy is worth more, and why?', twist: 'You sold a right, and your barrels fit perfectly. In the night the price jumps by 20 parts in 100. Do you lose if it jumps up, if it jumps down, or both? This is what it means to be short gamma, and why selling rights looks like easy money until one bad night.' },
    found: ['Along the wall stand the pots, one for each paper. When the owners come, each pot holds just enough, and is empty afterwards.', '"All my life people have asked me where the price of salt will go," says Delphine. "I have sold rights on it for thirty years. I never needed to know."'],
  },
  {
    id: 'a-million-nights', place: 'office', storm: .35, words: ['Close enough', 'Wrong or late', 'Still asking'],
    title: 'A million nights', job: 'Find what a strange game pays on average', need: [.85, .8, .8], sizes: ['8 games', '24 games, some with a cousin', '44 games, far finer answers'], par: 1194078,
    brief: ['In the back room stand Delphine\'s oldest games. Each has eight dials, and nobody remembers the rules. You set the dials with luck, a list of eight numbers from 0 to 1 that are all equally likely, and the game pays. People want to know what a game pays on average. Answer to within bet.within coins, before bet.due.', 'From midnight on, half of the games have a cousin: an older and simpler game with the same eight dials. What a cousin pays on average is painted on its side, as bet.cousin_average. The others have no cousin, and there bet.cousin is None. In those games a higher number on a dial never pays less.', 'At dusk a rough answer is enough. Later it must be up to eight times finer, and nobody gives you more time.'], calls: [...W, ['bet.play(luck)', 'part of a bet, 100 ticks', 'Play once with these eight numbers. Returns the coins it pays'],
      ['bet.cousin(luck)', 'part of a bet, 5 ticks', 'Play the cousin with eight numbers. bet.cousin is None if there is no cousin'],
      ['bet.cousin_average', 'part of a bet', 'What the cousin pays on average, exactly. None if there is no cousin'],
      ['bet.within', 'part of a bet', 'Your answer may be wrong by this many coins, not more'],
      ['answer(bet, coins)', '10 ticks', 'Say what the game pays on average, before bet.due'],
      ['import random', 'free', 'random.random() gives a number from 0 to 1'],
    ],
    start: `# Plays every game 300 times and takes the average.
import random

def luck():
    return [random.random() for _ in range(8)]

while is_open():
    wait()
    bet = take()
    total = 0
    for _ in range(300):
        total += bet.play(luck())
    answer(bet, total / 300)
`,
    setup(r, w) {
      const N = [8, 24, 44][w], bets = new Map<Host, Bet>(); let t = 500;
      for (let i = 0; i < N; i++) {
        const kin = w > 0 && i % 2 === 0, A = between(r, 20, 90), B = between(r, 4, 25) * (r.rnd() < .5 ? 1 : 1.5), C = B * between(r, .26, .36) * (r.rnd() < .5 ? 1 : -1), form = kin ? whole(r, 0, 2) : 3, c0 = form === 1 ? between(r, .5, .7) : between(r, .12, .4), g = [(x: number) => x + .15 * x * x, (x: number) => Math.abs(x) * 1.5, (x: number) => x * x * .7, (x: number) => x][form];
        const pay = (x: number) => A + B * g(x) + C * Math.max(0, x - c0), slope = pick(r, [.3, .45, 2.2, 3, -.5, -2]), base = between(r, 40, 80), cousin = kin ? (x: number) => base + B * slope * g(x) : null, truth = over(pay), gm = over(g), vv = over(x => (pay(x) - truth) ** 2);
        // How much one play still shakes when it is used well: next to its cousin, or next to its opposite.
        const beta = over(x => (pay(x) - truth) * (g(x) - gm)) / over(x => (g(x) - gm) ** 2), left = kin ? over(x => (pay(x) - truth - beta * (g(x) - gm)) ** 2) : 2 * over(x => ((pay(x) + pay(-x)) / 2 - truth) ** 2);
        const n = w ? between(r, ...([[110, 220], [180, 420]] as [number, number][])[w - 1]) : 260, within = 3 * Math.sqrt((w ? left : vv) / n), at = t, fine = Number(within.toPrecision(2));
        const l = r.letter(at, at + [60000, 110000, 170000][w], i % 40, { within: new Flt(fine), cousin: null, cousin_average: cousin ? new Flt(over(cousin)) : null }, 'bet'), b: Bet = { pay, cousin, truth, within: fine, dots: [], last: 0, avg: [], n: 0, total: 0, every: 1 }; bets.set(l.h, b);
        const read = (x: Val, f: string) => { if (l.state !== 'hand') raise('ValueError', l.state === 'gone' ? `that bet is already answered, so ${f}() is closed` : 'take() the bet first'); const u = items(x, 'luck', DICE); let s = 0; u.forEach((v, j) => { if (v < 0 || v > 1) raise('ValueError', `number ${j} of luck is ${v}. Each must be from 0 to 1`); s += Math.min(FACES - 1, Math.floor(v * FACES)) }); r.world.cur = b; return (s - TOP / 2) / SPREAD };
        l.h.at.play = method('play(luck)', (_v, [x]) => { const s = read(x, 'play'); r.spend(100); const y = b.pay(s); b.last = y; b.n++; b.total += y; if (b.n % b.every === 0) { b.avg.push(Math.min(6, Math.abs(b.total / b.n - b.truth) / b.within)); if (b.avg.length >= 80) { b.avg = b.avg.filter((_, j) => j % 2); b.every *= 2 } } if (!b.cousin) b.dots.push([s, y]); if (b.dots.length > 50) b.dots.shift(); return new Flt(y) });
        if (cousin) l.h.at.cousin = method('cousin(luck)', (_v, [x]) => { const s = read(x, 'cousin'); r.spend(5); const y = cousin(s); if (b.n) { b.dots.push([y, b.last]); if (b.dots.length > 50) b.dots.shift() } return new Flt(y) });
        t += between(r, .7, 1.3) * [38000, 26000, 44000][w];
      }
      Object.assign(r.world, { bets, cur: [...bets.values()][0], errs: [] as number[], bad: [] as boolean[] }); r.dawn = t + 400000;
    },
    api: r => ({
      answer: (vm, [h, x]) => {
        const l: Letter = r.held(h, 'answer'), b: Bet = r.world.bets.get(l.h), y = real(x, 'the answer'); r.spend(10); const off = Math.abs(y - b.truth) / b.within, late = vm.now > l.due; r.world.errs.push(Math.min(4, dp(off))); r.world.bad.push(off > 1 || late); r.world.cur = b;
        if (off > 1) { l.state = 'gone'; r.lost++; r.blame(`bet ${l.h.at.id} pays ${b.truth.toFixed(2)} on average. You said ${y.toFixed(2)} after ${b.n} plays, but it had to be within ${b.within}`); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); return null;
      },
    }),
    view: r => {
      const w = r.world, b: Bet = w.cur, d = b.dots, xs = d.map(p => p[0]), ys = d.map(p => p[1]), at = (v: number, a: number[]) => { const lo = Math.min(...a), hi = Math.max(...a); return hi > lo ? .03 + .94 * (v - lo) / (hi - lo) : .5 }, from = Math.max(0, w.errs.length - 24);
      return [
        { kind: 'graph', label: b.cousin ? 'The last plays of this game. Right: its cousin paid more. Up: the game paid more' : 'The last plays of this game, which has no cousin. Right: higher luck. Up: it paid more', nodes: d.map((p, i) => ({ x: at(p[0], xs), y: 1 - at(p[1], ys), s: (i === d.length - 1 ? 2 : 1) as 1 | 2 })), edges: [] },
        { kind: 'line', label: `How far the plain average of its ${b.n} plays is from the truth. 1 is the most that is allowed`, v: b.avg.map(x => dp(x)), limit: 1, max: 4 },
        { kind: 'bars', label: 'How far off your last answers were. 1 is the most that is allowed. Red: too far off, or late', v: w.errs.slice(from), limit: 1, max: 4, bad: w.bad.slice(from).flatMap((x: boolean, i: number) => x ? [i] : []) },
      ];
    },
    hints: ['Watch the second panel. The error falls quickly at first, and then it nearly stands still. To halve it you need four times as many plays. For an answer that is eight times finer, how many times more is that? No clock allows it.', 'So the plays must shake less. Look at the first panel when the cousin gets the same luck as the game. When the cousin pays more than its average, what does the game do? You know exactly how far the cousin was above its average. And for a game without a cousin: if some luck was very good, which luck would be just as bad?', 'Every luck has an opposite: 1 - x for each number. It is just as likely, and the average of the two results hardly moves. With a cousin, take away the part of the result that the cousin explains. But the cousin may pay in bigger or smaller steps, or even in the other direction. Measure how much the game moves when the cousin moves by one coin. And stop when your own error, not your patience, says so.', 'while True:\n    u = [random.random() for _ in range(8)]\n    y = bet.play(u)\n    if bet.cousin:\n        x = bet.cousin(u)      # the same luck\n    else:\n        y = ...                # the average of u and its opposite\n    # keep n and the sums of x, y, x*x, y*y and x*y\n    # pull = how much y moves for one coin of x:\n    #        (average of x*y - average x * average y) / (spread of x) ** 2\n    # left = what still shakes in y after pull * x is taken away\n    # error = (left / n) ** 0.5. Stop when about 3 * error < bet.within\n# answer: average y - pull * (average x - ...)'],
    card: { name: 'Monte Carlo with control variates and antithetic draws', plain: 'The error of an average shrinks only with the square root of the number of plays. So it is cheaper to make each play shake less: subtract what a relative with a known average explains, or pair each luck with its opposite.', work: 'Banks price options without a formula this way, and compute the risk of a whole book. The classic pair is an option on the ordinary average of a price with its cousin on the geometric average, which has a formula. In A/B tests the same trick is called CUPED: the cousin is what each user did before the test. The same luck for two versions of a program is called common random numbers. Set one seed for a whole run, so that others can repeat it, never a new seed inside the loop. Our games are simple under the paint: each depends only on the sum of eight dice.', practise: 'In real Python, estimate the average of math.exp(u) for u from 0 to 1, once with 1,000 plain draws and once with 500 pairs of u and 1 - u. The truth is e - 1. Repeat both 200 times and compare the spread: the pairs come more than five times closer', say: 'After 10,000 draws your error is 0.10. How many draws do you need for 0.01? What would you try before that?', twist: 'A game pays the same for a luck and for its opposite. What do you gain from pairs there, and what do they cost? And if you look at the error after every play and stop at the first moment when it seems small, which way does that fool you?' },
    found: ['One after the other the games fall quiet. On each of them now stands a number, written with a steady hand.', 'Under the oldest game lies a slip of paper from Delphine. "Played it 40,000 times to be sure. Then sat down and thought for one hour. 400 would have been enough."'],
  },
  {
    id: 'eggs-and-baskets', place: 'river', storm: .45, words: ['Calm enough', 'Shaken', 'Still waiting'],
    title: 'Eggs and baskets', job: 'Spread the coins so that they shake least', need: [.9, .85, .75], sizes: ['4 boats, 60 days of records', '10 boats, 40 days', '20 boats, 23 days'], par: 710164,
    brief: ['Customers bring Delphine 100 coins and the record of a harbour. They want to buy shares in its boats. record[day][boat] says how many coins one share of that boat brought on that day, above or below its usual day.', 'In the long run all these boats earn the same. So only one question is left: how to split the coins, so that the whole purse shakes as little as possible from day to day. Write split(record). Return one share for each boat, and the shares must add up to 1. A share may be below zero. Then you owe what this boat brings.', 'Your split is judged at sea, not in the record: by how these boats really move, year after year. It may shake at most 1.5 times as much as the calmest split there is. Later there are more boats, and the records get shorter.'], calls: [
      ['split(record)', 'you write this', 'Return a list with one share for each boat. The shares add up to 1'],
      ['record[day][boat]', 'part of split()', 'Coins above or below the usual day. len(record) is the number of days, len(record[0]) the number of boats'],
    ],
    driver: 'while _next():\n    _put(split(_record()))\n',
    start: `# Many boats, many baskets: the same share for each.
def split(record):
    boats = len(record[0])
    return [1 / boats] * boats
`,
    setup(r, w) {
      const Q = [10, 20, 28][w], T = [60, 40, 23][w], list: Harbour[] = Array.from({ length: Q }, () => {
        const fleets = [[], [5, 3], pick(r, [[14, 4], [15, 3], [13, 5]])][w], alone = [4, 2, 2][w], fleet = [...fleets.flatMap((k, i) => Array(k).fill(i)), ...Array(alone).fill(-1)], N = fleet.length, order = shuffle(Array.from({ length: N }, (_, i) => i), r.rnd), of: number[] = []; order.forEach((b, i) => of[b] = fleet[i]);
        const tie = fleets.map(() => between(r, ...([[0, 0], [.75, .85], [.68, .8]] as [number, number][])[w])), s = of.map(f => w === 1 && f < 0 ? between(r, 2, 3) : between(r, ...([[1.5, 2.2], [1.2, 3], [1.2, 2.3]] as [number, number][])[w])), C = s.map((a, i) => s.map((b, j) => a * b * (i === j ? 1 : of[i] >= 0 && of[i] === of[j] ? tie[of[i]] : 0)));
        const rows = Array.from({ length: T }, () => { const z = fleets.map(() => gauss(r)); return of.map((f, i) => dp(s[i] * (f < 0 ? gauss(r) : Math.sqrt(tie[f]) * z[f] + Math.sqrt(1 - tie[f]) * gauss(r)))) });
        const m = s.map((_, i) => mean(rows.map(x => x[i]))), S = s.map((_, i) => s.map((_, j) => sum(rows.map(x => (x[i] - m[i]) * (x[j] - m[j]))) / (T - 1))), one = solve(C, s.map(() => 1)); return { rows, C, S, order, best: 1 / Math.sqrt(sum(one)) };
      });
      r.world = { list, i: -1, N: list[0].order.length, shown: 0, w: null, got: [] as number[], said: [] as number[], bad: [] as boolean[] }; r.total = Q; r.dawn = 6e7;
    },
    api: r => ({
      _next: vm => { if (r.left <= 0) return false; r.waited += 400; vm.sleep(400); r.world.i++; r.emit('arrive', { id: r.world.i + 1 }); return true },
      _record: () => new List(r.world.list[r.world.i].rows.map((x: number[]) => new List(x.map(v => new Flt(v))))),
      _put: (_v, [x]) => {
        const w = r.world, h: Harbour = w.list[w.i]; if (x === null || x === undefined) raise('TypeError', 'split() returned nothing. Return a list with one share for each boat'); const s = items(x, 'the shares', w.N), all = sum(s); if (!(Math.abs(all - 1) <= .01)) raise('ValueError', `the shares must add up to 1, and these add up to ${dp(all, 3)}. Divide each by their sum`);
        const got = shake(s, h.C) / h.best, said = shake(s, h.S) / h.best, ok = got <= LIMIT, road = w.i % 40; w.w = s; w.shown = w.i; w.got.push(Math.min(5, dp(got))); w.said.push(Math.min(5, dp(said))); w.bad.push(!ok);
        if (ok) { r.good++; r.emit('send', { road, late: false }) } else { r.lost++; r.blame(`customer ${w.i + 1}: these shares shake ${got.toFixed(2)} times as much as the calmest split of these boats. In the old record they shook ${said.toFixed(2)} times as much`); r.emit('lost', { road }) } return null;
      },
    }),
    view: r => {
      const w = r.world, h: Harbour = w.list[w.shown], o = h.order, tie = (i: number, j: number) => h.S[i][j] / Math.sqrt(h.S[i][i] * h.S[j][j]), v = o.flatMap(i => o.map(j => { const c = tie(i, j); return i === j ? 5 : c > .5 ? 2 : c > .25 ? 1 : c < -.4 ? 3 : 0 })), from = Math.max(0, w.got.length - 40);
      return [
        { kind: 'grid', label: 'Each boat against each other, by the record. Yellow: good days together. Red: opposite days', w: w.N, v },
        { kind: 'bars', label: 'The shares you gave, in percent, in the same order. Below zero: borrowed. Red: more than half', v: o.map(i => w.w ? dp(w.w[i] * 100, 0) : 0), names: o.map(i => String(i)), bad: w.w ? o.flatMap((i, k) => Math.abs(w.w[i]) > .5 ? [k] : []) : [] },
        { kind: 'line', label: 'How much the coins shook, 1 is the calmest split. Line: at sea. Dashed: in the old record', v: w.got.slice(from), v2: w.said.slice(from), limit: LIMIT },
      ];
    },
    hints: ['Look at the squares. There are yellow blocks: boats that have their good and bad days together. If fourteen of twenty boats are one block, and each boat gets the same share, how many baskets do you really have?', 'What matters is not only how much a boat shakes, but how much it shakes together with the others. For two boats, take the distance from the usual day on each day, multiply the two, and take the average. Now you have a table of boats against boats. How much does a purse with given shares shake, if you know this table?', 'The purse is calmest when moving one coin from any boat to any other changes nothing. That happens when table times shares gives the same number in every row. So solve the equations with 1 on the right side, and divide by the sum. Then look at the lowest panel in the rush: the split is wonderful in the old record and terrible at sea. With 23 days and 20 boats, many ties in the table are chance. How strongly should you believe them?', 'def split(record):\n    # usual[i], then table[i][j] = average of (day[i] - usual[i]) * (day[j] - usual[j])\n    for i in range(boats):\n        for j in range(boats):\n            if i != j:\n                table[i][j] *= ...      # believe only a part of a tie\n    share = solve(table, [1.0] * boats)  # your own Gauss elimination\n    total = sum(share)\n    return [s / total for s in share]'],
    card: { name: 'Minimum variance portfolio with a shrunk covariance matrix', plain: 'The risk of a basket depends on how its parts move together, not on how many parts there are. The table of these ties is called the covariance matrix. Measured from few days it is full of chance, and an exact solver bets everything on exactly that chance. Pulling the ties towards zero makes the answer worse in the past and better in the future.', work: 'Funds and trading firms use such a table to see the risk of all their positions together. They shrink it (Ledoit and Wolf), or build it from a few common causes, a factor model. Our 20 boats need 210 numbers for the table, and the record has only 460. What we left out: real things do not all earn the same, and what they will earn is even harder to measure than the ties. Real ties also get stronger in a crisis, just when you need them weak. This is a simulation and no advice.', practise: 'With numpy, make 23 rows and 20 columns of random numbers. Compute np.linalg.eigvalsh(np.cov(x.T)). All true values are 1. See how small the smallest one is, and remember that a solver divides by it', say: 'You own 14 shares that all shake equally, and each two have a correlation of 0.7. How much calmer is this than one share? And with a thousand such shares?', twist: 'Forbid shares below zero, and even the raw table gives a decent split. Why does this simple rule protect you from chance? Then try to choose the amount of doubt from the record itself, instead of by hand.' },
    found: ['The boats come in, one happy, one sad. In the purse the coins lie still.', '"I once owned fourteen boats and slept very well," says Delphine. "Then I learned that all fourteen went home through the same strait."'],
  },
  {
    id: 'the-dice-house', place: 'yard', storm: .9, boss: true, words: ['Judged right', 'Judged wrong', 'In the queue'],
    title: 'The dice house', job: 'Tell a good system from a lucky one', need: [.9, .9, .94], sizes: ['10 visitors, honest beginners', '36 visitors', '84 visitors, every kind of mistake'], par: 106752,
    brief: ['Tonight half of Lowmere stands in the yard. Everybody has a system for trading in the papers of shops, and a year of trades to prove it. Delphine lends her coins to the good ones. "None of them is a liar," she says. "Most of them are wrong."', 'Write trust(system). Return True if the system will still win in the next year, after the fees. A trade is decided in the evening of trade.day, when the move of that day is already over. The paper is owned during the next day and then sold. With trade.side 1 you win when the shop moves up, with -1 when it moves down. Each trade costs FEE.', 'system.book has only the shops that are still open today, and says None for the others. system.tried is how many systems the visitor tried, before choosing this one to show you. If it is None, they have forgotten. But they know system.chosen, the day on which they looked at the trades so far and chose.'], calls: [
      ['trust(system)', 'you write this', 'Return True to lend the coins, or False'],
      ['system.trades', 'part of system', 'All trades of the year, in order. Each has .day, .shop and .side, 1 or -1'],
      ['system.book(shop, day)', 'part of system, 1 tick', 'The move of a shop on a day, in percent. None if the shop is not open any more today'],
      ['system.old_book(shop, day)', 'part of system, 3 ticks', 'The same for shops that have closed since then. None if the shop is still open'],
      ['system.tried', 'part of system', 'How many systems this visitor tried and compared, or None'],
      ['system.chosen', 'part of system', 'The day on which this system was chosen. If it is DAYS, all days were used for choosing'],
      ['FEE', 'free', 'What each trade costs, in percent'],
      ['DAYS', 'free', 'How many days the book has, from 0'],
      ['import math', 'free', 'math.sqrt and math.log are here'],
    ],
    driver: 'while _next():\n    _said(trust(_system()))\n',
    start: `# Goes through the old trades. A system that won is a good system.
def trust(system):
    won = 0
    for trade in system.trades:
        move = system.book(trade.shop, trade.day)
        if move is not None:
            won += trade.side * move
    return won > 0
`,
    setup(r, w) {
      const mix: [Kind, string][] = w === 0 ? [...Array(5).fill(['true', 'dusk']), ...Array(5).fill(['fee', 'dusk'])] : ([['dawn', '', 3], ['shut', '', 3], ['fee', '', 3], ['many', '', 4], ['storm', '', 3], ['old', '', 4], ['true', 'small', 4], ['true', 'late', 2], ['true', 'fallen', 2], ['true', 'strong', 3], ['true', 'pair', 2], ['true', 'clean', 4]] as [Kind, string, number][]).flatMap(([k, f, n]) => Array(w === 1 ? Math.ceil(n * .9) : Math.round(n * 2.3)).fill([k, f]));
      shuffle(mix, r.rnd); const n = [10, 36, 84][w]; const list = mix.slice(0, n).map(([k, f], i) => visitor(r, i + 1, k, f)); r.world = { list, i: -1, done: [] as { t: string; bad: boolean }[], miss: Object.fromEntries(Object.keys(WHY).map(k => [k, 0])), shown: 0 }; r.total = list.length; r.dawn = 6e7;
      for (const s of list) { const at = new Map(s.names.map((x, i) => [x, i])), look = (x: Val, d: Val, f: string) => { if (typeof x !== 'string') raise('TypeError', `${f}() needs the name of a shop, such as trade.shop, not ${typeName(x ?? null)}`); const g = at.get(x) ?? raise('ValueError', `there is no shop called ${x.slice(0, 30)} in this book`); if (typeof d !== 'number') raise('TypeError', `${f}() needs a day, a whole number, not ${typeName(d ?? null)}`); if (d < 0 || d >= DAYS) raise('ValueError', `this book has the days 0 to ${DAYS - 1}, not ${d}`); return g }, say = (g: number, d: number) => new Flt(s.moves.get(g * 1000 + d) ?? dp(((Math.imul(g * 1000 + d + 7, 2654435761) >>> 0) / 2 ** 32 - .5) * 4, 3)); s.h.at.book = method('book(shop, day)', (_v, [x, d]) => { const g = look(x, d, 'book'); r.spend(1); return s.shut.has(g) ? null : say(g, d as number) }); s.h.at.old_book = method('old_book(shop, day)', (_v, [x, d]) => { const g = look(x, d, 'old_book'); r.spend(3); return s.shut.has(g) ? say(g, d as number) : null }) }
    },
    consts: () => ({ FEE: new Flt(FEE), DAYS }),
    api: r => ({
      _next: vm => { if (r.left <= 0) return false; r.waited += 500; vm.sleep(500); r.world.i++; r.emit('arrive', { id: r.world.i + 1 }); return true },
      _system: () => r.world.list[r.world.i].h,
      _said: (_v, [x]) => {
        const w = r.world, s: System = w.list[w.i]; if (x === null || x === undefined) raise('TypeError', 'trust() returned nothing. Return True or False'); if (typeof x !== 'boolean') raise('TypeError', `trust() must return True or False, not ${typeName(x)}`); const ok = x === s.ok, road = w.i % 40, end = s.year[s.year.length - 1]; w.shown = w.i; w.done.push({ t: s.short, bad: !ok }); if (!ok) w.miss[s.kind]++;
        if (ok) { r.good++; r.emit('send', { road, late: false }) } else { r.lost++; r.blame(x ? `visitor ${w.i + 1}: you trusted, and the next year it lost. ${LONG[s.kind](s)}` : `visitor ${w.i + 1}: you sent a good system away. The next year it won. ${s.long}`); r.emit('lost', { road }) } return null;
      },
    }),
    view: r => {
      const w = r.world, s: System = w.list[w.shown], from = Math.max(0, w.done.length - 6), last = w.done.slice(from), kinds = Object.keys(WHY) as Kind[];
      return [
        { kind: 'line', label: w.done.length ? `Visitor ${w.shown + 1}, judged last. Line: the year they showed you. Dashed: the year after` : 'The first visitor stands before you. Line: the year they show you', v: s.claim, v2: w.done.length ? s.year : [] },
        { kind: 'bars', label: 'Your wrong answers, by what was hidden in the system. The last bar: good ones sent away', v: kinds.map(k => w.miss[k]), names: kinds.map(k => k === 'true' ? 'good, sent away' : WHY[k]), bad: kinds.flatMap((k, i) => w.miss[k] ? [i] : []) },
        { kind: 'cells', label: 'The last visitors: what their system was, and why. Red: you were wrong about it', v: last.map((x: any) => x.t), bad: last.flatMap((x: any, i: number) => x.bad ? [i] : []) },
      ];
    },
    hints: ['The second panel counts your mistakes by their cause. Begin with the longest bar. In most of them the record is not false. It answers a different question than "What would I have earned?"', 'Go through one trade slowly. When did they know what they know? Which move can they still catch? What happened to the papers of a shop that closed? What did the trade cost? If fourteen trades of one day all win together, how many times were they right?', 'Turn the year into one number for each day. Then compare the average with its own error: the average, divided by the spread over the square root of the number of days. A lucky system rarely gets above 2. But let 1,000 people throw dice, and the best of them gets above 3. So the bar must rise with the number of tries. And if nobody knows that number, use only days that nobody had seen when they chose.', 'def trust(system):\n    days = {}\n    for trade in system.trades:\n        # 1. skip days that were used for choosing, if tried is None\n        # 2. the move you can really catch, from one book or the other\n        # 3. side * move, minus the fee\n        # 4. add it to its day\n    n = len(days)\n    score = ...      # average / (spread / math.sqrt(n))\n    luck = math.sqrt(2 * math.log(...))   # about the best of so many lucky ones\n    return score > max(2, luck + ...)'],
    card: { name: 'Honest backtesting: lookahead, survivorship, costs, clean days and the deflated Sharpe ratio', plain: 'A backtest is a claim about the future, and it can be wrong in many quiet ways. Use only what was known then, include what has disappeared, pay the costs, count independent proof, and raise the bar with each system that was tried. The best of n lucky systems scores a little less than the square root of 2 * log(n).', work: 'The score here is the t-statistic: the Sharpe ratio of one day times the square root of the number of days. Lopez de Prado and Bailey call the bar that rises with the tries the deflated Sharpe ratio. The same trap waits in A/B tests with twenty metrics, and in a model that was tuned on its own test set. What we left out: the trades themselves move the price, orders are not always filled, and good systems stop working when others find them. A real next year is also much more noisy than the dashed line. This is a simulation and no advice.', practise: 'In real Python, make 1,000 systems out of nothing: 250 days of random.gauss(0, 1) each. Keep the one with the best average / spread * sqrt(250). It will show a yearly Sharpe ratio a little above 3. Then give it 250 new days', say: 'A colleague shows you a strategy with a Sharpe ratio of 2 over one year. Which five questions do you ask, before you ask about the idea behind it?', twist: 'If the 1,000 systems are small changes of one idea, they are not 1,000 separate tries. How would you count them? And clean days stay clean only once: what happens to them, when you test a second idea on the same days?' },
    found: ['More than half of the visitors go home with only their own coins. It is the kindest thing that anybody did for them this year.', 'Delphine has a slip of paper in her pocket. "I once guessed a word of the Far Light, and it fitted," she says. "Then I counted how often I had guessed before. So I did not believe it, and watched for two hundred clear nights more. It is still the same word." She puts the slip face up on the table.', 'The fifteenth word is BRING.'],
  },
];
