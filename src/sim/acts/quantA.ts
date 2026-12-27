import { Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { NAMES, shuffle, gap, num, Flt, Host } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const whole = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const normal = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
/** Keeps a history short: when it is full, every second point goes. */
const track = (t: { v: number[]; v2: number[]; every: number; n: number }, x: number, y: number) => { if (t.n++ % t.every) return; t.v.push(x); t.v2.push(y); if (t.v.length > 78) { t.v = t.v.filter((_, i) => i % 2 === 0); t.v2 = t.v2.filter((_, i) => i % 2 === 0); t.every *= 2 } };
const history = () => ({ v: [0], v2: [0], every: 1, n: 0 });
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
/** The hidden record behind an object the player holds. */
const real = <T>(m: Map<Val, T>, h: Val, f: string, what: string): T => m.get(h) ?? raise('TypeError', `${f}() needs ${what}, not ${typeName(h ?? null)}`);

// ---- a fair price ----
/** One game: what the player reads, what it pays on average, one play of it, and the games inside. dice: the chance of each result, only for a die and for a sum of a few dice. */
type Toy = { kind: string; h: Host; fair: number; draw: () => number; kids: Toy[]; dice?: number[] };
type Bet = { l: Letter; g: Toy; sort: string; price: number };
const die = (r: Run, s: number) => 1 + Math.floor(r.rnd() * s);
const total = (a: number[]) => { let t = 0; for (const x of a) t += x; return t };
/** The builder of all games for one evening. */
const table = (r: Run, w: number) => {
  const make = (kind: string, at: Record<string, Val>, fair: number, draw: () => number, kids: Toy[] = [], dice?: number[]): Toy => ({ kind, h: new Host('game', { kind, ...at }), fair, draw, kids, dice }), tuple = (a: Toy[]) => new Tuple(a.map(x => x.h));
  const one = (s = pick(r, [4, 6, 6, 8, 10, 12, 20])) => make('die', { sides: s }, (s + 1) / 2, () => die(r, s), [], Array.from({ length: s + 1 }, (_, f) => f ? 1 / s : 0));
  const purse = (coin: number) => make('purse', { coin }, coin, () => coin);
  const sum = (a: Toy[]): Toy => { let c: number[] | undefined; if (a.length < 4 && a.every(x => x.dice)) { c = [1]; for (const x of a) { const n = Array(c.length + x.dice!.length - 1).fill(0); c.forEach((p, i) => x.dice!.forEach((q, j) => { n[i + j] += p * q })); c = n } } return make('sum', { parts: tuple(a) }, total(a.map(x => x.fair)), () => total(a.map(x => x.draw())), a, c) };
  const dice = (n: number) => Array.from({ length: n }, () => one()), few = (n: number) => { const a = Array.from({ length: n }, () => one(pick(r, [4, 6, 6, 8, 10]))); return n > 1 ? sum(a) : a[0] };
  const letters = () => { const n = whole(r, [3, 5, 9][w], [5, 12, 50][w]), coin = whole(r, 4, 15); return make('letters', { letters: n, coin }, coin, () => shuffle(Array.from({ length: n }, (_, i) => i), r.rnd).filter((x, i) => x === i).length * coin) };
  const lamp = (one_in: number, g: Toy) => make('lamp', { one_in, part: g.h }, g.fair / one_in, () => r.rnd() * one_in < 1 ? g.draw() : 0, [g]);
  const cup = () => { const s = pick(r, [6, 8, 10]), n = whole(r, 2, [2, 4, 6][w]), coin = whole(r, 6, 20); return make('cup', { count: n, sides: s, coin }, coin * n / s / (1 - (1 - 1 / s) ** n), () => { for (; ;) { let k = 0; for (let i = 0; i < n; i++) if (die(r, s) === s) k++; if (k) return k * coin } }) };
  /** The worth of k throws, begun at the last one: stop only when the result beats what is still to come. */
  const again = (k: number, g: Toy) => { const v = [0]; for (let i = 0; i < k; i++) v.push(total(g.dice!.map((p, x) => p * Math.max(x, v[i])))); return make('again', { times: k, part: g.h }, v[k], () => { for (let i = k; ; i--) { const x = g.draw(); if (i === 1 || x > v[i - 1]) return x } }, [g]) };
  const album = () => { const s = pick(r, [4, 6, 8, 10, 12, 20]); let h = 0; for (let k = 1; k <= s; k++) h += s / k; return make('album', { sides: s }, h, () => { const seen = new Set<number>(); let n = 0; while (seen.size < s) { seen.add(die(r, s)); n++ } return n }) };
  const swing = () => { const a = dice(whole(r, 5, 25)), m = total(a.map(x => x.fair)); return make('swing', { parts: tuple(a) }, total(a.map(x => { const s = x.dice!.length - 1; return (s * s - 1) / 12 })), () => (total(a.map(x => x.draw())) - m) ** 2, a) };
  const tries = () => again(w < 2 ? whole(r, 2, 4) : pick(r, [2, 2, 3, 8, 12]), few(whole(r, 1, w < 2 ? 2 : 3)));
  /** Two lamps, one inside the other, and a fortune behind them. */
  const rare = () => { const a = whole(r, 8, 30), b = whole(r, 8, 30), coin = Math.round((3 + r.rnd() * 6) * a * b); return lamp(a, lamp(b, w > 1 && r.rnd() < .5 ? sum([purse(coin), tries()]) : purse(coin))) };
  const sorts: Record<string, () => Toy> = {
    sum: () => sum([...dice(whole(r, ...([[2, 3], [4, 8], [16, 28]] as [number, number][])[w])), purse(whole(r, 2, 9))]), letters: () => r.rnd() < .5 ? letters() : sum([letters(), one()]),
    again: () => r.rnd() < .5 ? tries() : sum([tries(), tries()]), cup: () => r.rnd() < .5 ? cup() : sum([cup(), cup()]), lamp: rare, album: () => r.rnd() < .5 ? album() : sum([album(), album()]), swing,
    mixed: () => sum(shuffle(w ? [tries(), tries(), cup(), rare(), letters(), ...w > 1 ? [tries(), tries(), album(), cup(), ...dice(whole(r, 4, 8))] : dice(2)] : [letters(), ...dice(2), purse(whole(r, 2, 9))], r.rnd)),
  };
  return (sort: string) => sorts[sort]();
};
/** The bet as a tree for the board: the whole bet at the top, its parts below, at most 48 of them. */
const tree = (b: Bet, wrong: boolean): Panel => {
  const row: { g: Toy; up: number; deep: number; x: number }[] = [{ g: b.g, up: -1, deep: 0, x: 0 }]; for (let i = 0; i < row.length; i++) for (const k of row[i].g.kids) if (row.length < 48) row.push({ g: k, up: i, deep: row[i].deep + 1, x: 0 });
  let leaf = 0; const kids = (i: number) => row.flatMap((x, j) => x.up === i ? [j] : []), place = (i: number): number => { const k = kids(i); return row[i].x = k.length ? total(k.map(place)) / k.length : leaf++ }; place(0); const deep = Math.max(1, ...row.map(x => x.deep)), wide = Math.max(1, leaf - 1);
  return { kind: 'graph', label: `Bet ${b.l.h.at.id} at ${b.price} coins. Top: the whole. Below: its parts and their worth. Red: wrong choice`, nodes: row.map((x, i) => ({ x: leaf > 1 ? x.x / wide : .5, y: x.deep / deep, name: row.length < 9 || x.g.kind !== 'die' ? `${x.g.kind} ${round(x.g.fair, 1)}` : undefined, s: (i ? x.g.kind === 'die' || x.g.kind === 'purse' ? 1 : 4 : wrong ? 3 : 2) as 1 | 2 | 3 | 4 })), edges: row.flatMap((x, i) => i ? [{ a: x.up, b: i }] : []) };
};

// ---- how much ----
type Guest = { name: string; purse: number; round: number; end: number };
type Game = { g: number; round: number; pays: number; p: number; wins: number; tries: number; u: number };
/** How much a purse grows per bet on average, counted in logarithms, if a share f of it is staked. */
const growth = (p: number, b: number, f: number) => f >= 1 ? -Infinity : p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
const middle = (a: number[]) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 };

// ---- what you know now ----
type Note = { clerk: string; reds: number; spins: number; nights: number };
type Wheel = { h: Host; id: number; bent: boolean; before: number; notes: Note[]; due: number; at: number; odds: number; spins: number; over: boolean };
const RED = [.5, .7];
/** Chance of at most k reds in n spins, when red comes with chance p. */
const upTo = (n: number, k: number, p: number) => { if (k < 0) return 0; let t = (1 - p) ** n, s = t; for (let i = 1; i <= k; i++) { t *= (n - i + 1) / i * p / (1 - p); s += t } return Math.min(1, s) };
/** How many times more likely this note is with a bent wheel than with a fair one. */
const weight = (n: Note) => { if (n.clerk === 'Cato') return 1; const c = (p: number) => upTo(n.spins, n.reds, p) ** n.nights - upTo(n.spins, n.reds - 1, p) ** n.nights; return c(RED[1]) / c(RED[0]) };
const percent = (odds: number) => 100 / (1 + Math.exp(-odds));

// ---- walk home ----
type Walker = { h: Host; id: number; at: number; home: number; lean: number; stride: string; inn: number; back: number; thirst: number; danger: number; u: number; lamp: boolean; fell: boolean };
type Evening = { h: Host; id: number; at: number; due: number; w: Walker[]; lamps: number; left: number; over: boolean };
/** The chance to reach the water before home. */
const danger = (w: { at: number; home: number; lean: number; stride: string; inn: number; back: number; thirst: number }) => {
  if (w.stride === 'any' || (w.lean === .5 && !w.inn)) return 1 - w.at / w.home; const p = w.lean, q = 1 - p;
  if (!w.inn) { const k = Math.log(q / p); return k > 0 ? 1 - (Math.exp(k * (w.at - w.home)) - Math.exp(-k * w.home)) / (1 - Math.exp(-k * w.home)) : 1 - Math.expm1(k * w.at) / Math.expm1(k * w.home) }
  // With an inn: write each door as a + b * x, where x is the unknown chance at the door behind the inn. The inn's own door then gives x.
  const a = [0, 1], b = [0, 0], t = w.thirst; for (let i = 1; i < w.home; i++) if (i === w.inn) { a.push(0); b.push(1) } else { a.push((a[i] - q * a[i - 1]) / p); b.push((b[i] - q * b[i - 1]) / p) }
  const x = (a[w.inn] - t * a[w.back] - (1 - t) * q * a[w.inn - 1]) / (t * b[w.back] + (1 - t) * p); return 1 - (a[w.at] + b[w.at] * x) / (a[w.home] + b[w.home] * x);
};

const WAYS = ['no wind', 'wind in the back', 'wind in the face', 'any step', 'an inn'], way = (x: Walker) => x.inn ? 4 : x.stride === 'any' ? 3 : x.lean > .5 ? 1 : x.lean < .5 ? 2 : 0;
const name = (x: Walker) => x.inn ? 'inn' : x.stride === 'any' ? 'any step' : `lean ${x.lean}`;

export const quantA: Night[] = [
  {
    id: 'a-fair-price', place: 'office', storm: .2, words: ['Right choice', 'Wrong or late', 'On the table'],
    title: 'A fair price', job: 'Accept the good bets and refuse the bad ones', need: [.75, .9, .97], sizes: ['12 bets, small games', '80 bets, games inside games', '240 bets, big games'], par: 80004,
    brief: ['At the quiet end of the harbour stands a house with a green door and no clock. Delphine Marsh keeps it. "So you are the one who repairs things," she says. "Sit down. Would you like a bet?"',
      'She lays one after another on the table. If you accept a bet, you pay its price, the game is played once, and you get the coins it pays. Accept it if, over very many plays, it would pay more than its price. Refuse it if it would pay less. Decide before bet.due.',
      'Her games are made of smaller games. A sum can hold a lamp, and behind the lamp another game may wait. Read them with game.kind.',
      'You may play a bet with chalk money first, as often as you like. A good bet can still lose tonight. Delphine writes down whether your choice was right, not how the dice fell.'], calls: [
      ['is_open()', 'free', 'True while bets are still coming or waiting'], ['wait()', '1 tick', 'Sleep until there is a bet on the table'], ['take()', '2 ticks', 'Pick up the next bet. It has .price, .due and .game'],
      ['try_it(bet)', '80 ticks', 'Play the bet once with chalk money. Returns the coins it paid this time'],
      ['accept(bet)', '5 ticks', 'Pay the price and play'], ['refuse(bet)', '5 ticks', 'Give the bet back'],
      ["game.kind == 'die'", 'part of a bet', 'A die with game.sides sides is thrown. Pays the face it shows'],
      ["game.kind == 'purse'", 'part of a bet', 'Pays game.coin, always'],
      ["game.kind == 'sum'", 'part of a bet', 'Every game in the tuple game.parts is played. Pays all of it together'],
      ["game.kind == 'letters'", 'part of a bet', 'game.letters letters go blindly into their envelopes, one in each. Pays game.coin for every letter in the right envelope'],
      ["game.kind == 'lamp'", 'part of a bet', 'From Midnight on. The lamp lights up with a chance of 1 in game.one_in. Then game.part is played. If it stays dark, it pays nothing'],
      ["game.kind == 'cup'", 'part of a bet', 'From Midnight on. game.count dice with game.sides sides are thrown under a cup. Delphine looks. If no die shows its highest face, she throws them all again, until one does. Pays game.coin for each die that shows its highest face'],
      ["game.kind == 'again'", 'part of a bet', 'From Midnight on. game.part is a die, or a sum of two or three dice. All of it is thrown up to game.times times. After each throw you may stop. Pays the last throw. Delphine plays it for you as well as it can be played'],
      ["game.kind == 'album'", 'part of a bet', 'Only in the rush. A die with game.sides sides is thrown until every face has been seen. Pays one coin for each throw'],
      ["game.kind == 'swing'", 'part of a bet', 'Only in the rush. The dice in game.parts are thrown and added up. Pays the distance between that sum and its average, multiplied by itself'],
    ],
    start: `# Play each bet 40 times with chalk money. Accept it if it paid more than its price.
while is_open():
    wait()
    bet = take()
    won = 0
    for _ in range(40):
        won += try_it(bet)
    if won / 40 > bet.price:
        accept(bet)
    else:
        refuse(bet)
`,
    setup(r, w) {
      const sorts = [['sum', 'letters', 'mixed'], ['sum', 'letters', 'again', 'again', 'cup', 'lamp', 'mixed', 'mixed'], ['sum', 'letters', 'again', 'again', 'again', 'cup', 'lamp', 'album', 'swing', 'mixed', 'mixed', 'mixed']][w], n = [12, 80, 240][w], G = [3600, 3300, 2600][w], [lo, hi] = [[.3, .5], [.1, .22], [.05, .12]][w], build = table(r, w), bets = new Map<Val, Bet>(); let t = 0;
      for (const p of shuffle(Array.from({ length: n }, (_, i) => ({ sort: sorts[i % sorts.length], good: Math.floor(i / sorts.length) % 2 === 0 })), r.rnd)) { const g = build(p.sort), e = lo + r.rnd() * (hi - lo), price = round(g.fair * (p.good ? 1 - e : 1 + e)), l = r.letter(t, t + 14000, whole(r, 0, 39), { price: new Flt(price), game: g.h }, 'bet'); bets.set(l.h, { l, g, sort: p.sort, price }); t += G * .5 + gap(r, G * .5) }
      const kinds = [...new Set(sorts)]; r.world = { bets, purse: 0, worth: 0, hist: history(), last: null as { b: Bet; bad: boolean } | null, wrong: Array(kinds.length + 1).fill(0), kinds }; r.dawn = Math.round(t * 1.5 + 6000);
    },
    api: r => {
      const w = r.world;
      const decide = (h: Val, yes: boolean) => {
        const l = r.held(h, yes ? 'accept' : 'refuse'), b: Bet = w.bets.get(l.h), right = yes === b.g.fair > b.price; r.spend(5); const late = r.vm.now > l.due;
        if (yes) { w.purse += b.g.draw() - b.price; w.worth += b.g.fair - b.price } track(w.hist, w.purse, w.worth); w.last = { b, bad: !right }; if (!right) w.wrong[w.kinds.indexOf(b.sort)]++; else if (late) w.wrong[w.kinds.length]++;
        if (right) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`you ${yes ? 'accepted' : 'refused'} bet ${l.h.at.id} (${b.sort}) at ${b.price} coins. Over very many plays it pays ${round(b.g.fair)}`); r.emit('lost', { road: l.road }) } return null;
      };
      return { try_it: (_v, [h]) => { const l = r.held(h, 'try_it'); r.spend(80); return new Flt(w.bets.get(l.h).g.draw()) }, accept: (_v, [h]) => decide(h, true), refuse: (_v, [h]) => decide(h, false) };
    },
    view: r => { const w = r.world; return [
      w.last ? tree(w.last.b, w.last.bad) : { kind: 'graph', label: 'The last bet you judged, taken apart. Nothing yet', nodes: [], edges: [] },
      { kind: 'bars', label: 'Wrong choices by the kind of bet, and right ones that came too late', v: w.wrong.slice(), names: [...w.kinds, 'too late'], max: 5, bad: w.wrong.flatMap((x: number, i: number) => x ? [i] : []) },
      { kind: 'line', label: 'Coins won so far. Dashed: what your choices were worth on average', v: w.hist.v.slice(), v2: w.hist.v2.slice() },
    ] },
    hints: ['After each choice, the first panel takes the bet apart and shows what every part was worth. The second counts your mistakes by kind. A fortune behind two lamps pays nothing on nearly every try, and in the rush the chalk itself takes too long.',
      'Forget one evening. Imagine a very large number of them. A die with six sides shows 3.5 on average. What does the sum of ten such dice show on average, and do you have to know every possible sum to say so? Now you may throw that die once more if you do not like it. Is 3.5 still all you need to know?',
      'A sum passes averages on, always, even when its parts disturb each other: ask how much each single letter brings, then add. So does a lamp. A choice does not: for the game thrown again you need the chance of every result, and you begin with the last throw and go backwards. Work that list out only there, because for a big sum it takes for ever. For the cup, the evenings without a highest face never happen, so the others share the whole average between them.',
      "def worth(game):\n    if game.kind == 'sum':\n        return sum(worth(part) for part in game.parts)\n    if game.kind == 'lamp':\n        return ...       # worth(game.part), but only 1 time in one_in\n    if game.kind == 'letters':\n        ...              # one letter: chance ... times coin. Then all\n    if game.kind == 'cup':\n        ...              # average without the rule / chance that it is offered\n    if game.kind == 'again':\n        chance = chances(game.part)   # {result: chance}\n        value = 0                     # with no throws left\n        for _ in range(game.times):\n            value = ...  # average of max(result, value)\n        return value\n    ...\n\n# then: accept(bet) if worth(bet.game) > bet.price"],
    card: { name: 'Expected value: linearity, conditioning, optimal stopping', plain: 'The fair price of a bet is its average over very many plays. The average of a sum is the sum of the averages, even if the parts depend on each other. The average of a choice is not the choice of the averages: being allowed to throw again is worth something, and to know how much you need all the chances.', work: 'Trading firms ask exactly these games in interviews, and then say: make me a market on it. Each has a name: letters in wrong envelopes (matching), the album (coupon collector), stopping after a good throw (optimal stopping). The swing game pays the variance, which also adds up over a sum, but only when the parts are independent. Contracts that pay the variance of a price are really traded. The trap behind the lamps is real too: a sample of a hundred quiet days says nothing about a thing that comes once in a thousand. Left out tonight: at work nobody tells you the odds, and the person who offers the bet may know more than you.', practise: 'LeetCode 837 New 21 Game, 808 Soup Servings, 528 Random Pick with Weight', say: 'I throw two dice and tell you that at least one is a six. What is the chance that both are? Now I tell you that the left one is a six. Why is the answer different?', twist: 'You may throw a die up to three times, but each new throw costs half a coin. What is the game worth now, and when do you stop?' },
    found: ['Delphine closes her book. "Some of your good bets lost tonight," she says, "and you were right each time. Most people never learn to tell those two apart."',
      'On the wall hangs a photograph of a girl with oil on her hands. "My niece Juno," says Delphine. "She never bets. She only wanted to know what was inside the dice."'],
  },
  {
    id: 'how-much', place: 'yard', storm: .35, words: ['Reached the goal', 'Went home poor', 'Still playing'],
    title: 'How much', job: 'Decide how many coins to put on each bet', need: [.6, .7, .8], sizes: ['10 guests, 15 rounds', '20 guests, 100 rounds', '40 guests, 250 rounds, thin records'], par: 189,
    brief: ['"Finding a good bet is the easy half," says Delphine. "Now show me what you do with it." Tonight you decide for her guests. Each of them brings 100 coins and hopes to go home with GOAL coins or more. A guest with less than one coin goes home at once.',
      'In every round each guest is offered one game. For each coin on the table, a win brings bet.pays coins on top and the coin back. A loss takes the coin. Delphine has a record: in bet.tries tries the game was won bet.wins times. "My record never lies," she says. "But sometimes it is short."',
      'You say how many coins the guest puts on the table. Coins can be cut into small parts. If you say nothing, the guest waits for the next round.'], calls: [
      ['is_open()', 'free', 'True while a guest is still playing'], ['GOAL', 'free', 'The coins with which a guest goes home happy'],
      ['next_bet()', '1 tick', 'The next game. It has .guest, .purse (the coins this guest has now), .pays, .wins, .tries and .rounds_left'],
      ['stake(bet, coins)', '1 tick', 'Put coins on the bet and play it. Returns True if it was won. At most bet.purse'],
    ],
    start: `# A bet is good if it brings back more than it takes. Then be brave: half of the purse.
while is_open():
    bet = next_bet()
    chance = bet.wins / bet.tries
    if chance * (1 + bet.pays) > 1:
        stake(bet, bet.purse / 2)
`,
    setup(r, w) {
      const G = [10, 20, 40][w], R = [20, 120, 300][w], games: Game[] = [];
      for (let k = 0; k < R; k++) for (let g = 0; g < G; g++) {
        const pays = !w ? pick(r, [1, 1, 1.5]) : pick(r, [.25, .5, 1, 2, 4, 9, 20, 30]), even = 1 / (1 + pays); let p = 0, tries = 1000;
        if (!w) p = r.rnd() < .75 ? even * (1.55 + r.rnd() * .2) : even * (.5 + r.rnd() * .3);
        else { const x = Math.log(1 / pays) + normal(r) * 1.15; p = 1 / (1 + Math.exp(-x)); if (w === 2) tries = whole(r, 5, 30) }
        let wins = 0; if (tries > 100) wins = Math.min(tries, Math.max(0, Math.round(tries * p + normal(r) * Math.sqrt(tries * p * (1 - p))))); else for (let i = 0; i < tries; i++) if (r.rnd() < p) wins++; games.push({ g, round: k, pays, p, wins, tries, u: r.rnd() });
      }
      // Luck is shared out evenly over a guest's evening: for each kind of game, every tenth of the luck comes about equally often.
      for (let g = 0; g < G; g++) for (const b of [1, 1.5, .25, .5, 2, 4, 9, 20, 30]) { const mine = shuffle(games.filter(x => x.g === g && x.pays === b), r.rnd); mine.forEach((x, i) => { x.u = (i + r.rnd()) / mine.length }) }
      const START = 100, GOAL = [250, 1000, 10000][w], names = shuffle(NAMES.slice(), r.rnd);
      r.world = { games, next: 0, G, R, START, GOAL, guests: Array.from({ length: G }, (_, i) => ({ name: names[i], purse: START, round: 0, end: 0 }) as Guest), open: null, byBet: new Map<Val, Game>(), hist: history(), last: [] as { f: number; bad: boolean }[], round: 0, broke: 0 }; r.total = G; r.dawn = G * R * 400;
    },
    consts: r => ({ GOAL: r.world.GOAL }),
    api: r => {
      const w = r.world, dbl = (x: number) => Math.log2(Math.max(x, .5) / w.START);
      const done = (g: Guest, i: number) => { if (g.end) return; g.end = g.purse >= w.GOAL ? 1 : 2; if (g.end === 1) { r.good++; r.emit('send', { road: i % 40, late: false }) } else { r.lost++; r.blame(g.purse < 1 ? `${g.name} had less than one coin left after round ${g.round + 1}, and went home` : `${g.name} went home with ${Math.floor(g.purse)} coins, and wanted ${w.GOAL}`); r.emit('lost', { road: i % 40 }) } };
      const close = () => { const b: Game | null = w.open; if (!b) return; w.open = null; const g: Guest = w.guests[b.g]; g.round = b.round; if (b.round === w.R - 1) done(g, b.g); if (b.g === w.G - 1) { const p = w.guests.map((x: Guest) => x.purse); track(w.hist, dbl(middle(p)), dbl(p.reduce((x: number, y: number) => x + y, 0) / w.G)); w.round = b.round + 1 } };
      return {
        next_bet: () => {
          r.spend(1); close(); let b: Game | undefined; while ((b = w.games[w.next]) && w.guests[b.g].end) { w.open = null; w.next++ } if (r.left <= 0) return null; w.next++; w.open = b!; const g: Guest = w.guests[b!.g];
          const h = new Host('bet', { guest: g.name, purse: new Flt(g.purse), pays: new Flt(b!.pays), wins: b!.wins, tries: b!.tries, rounds_left: w.R - b!.round }); w.byBet.set(h, b!); return h;
        },
        stake: (_v, [h, x]) => {
          const b = real<Game>(w.byBet, h, 'stake', 'a bet from next_bet()'), g: Guest = w.guests[b.g]; let c = num(x ?? undefined, 'the stake'); r.spend(1); if (b !== w.open) raise('ValueError', 'that bet is already over. Use the newest one from next_bet()'); if (c < 0) raise('ValueError', `the stake must be 0 or more, not ${round(c)}`); if (c > g.purse * (1 + 1e-9)) raise('ValueError', `${g.name} has only ${round(g.purse)} coins, so ${c < 1e12 ? `a stake of ${round(c)}` : 'such a big stake'} is not possible`); c = Math.min(c, g.purse);
          const f = g.purse ? c / g.purse : 0, won = b.u < b.p; g.purse += won ? c * b.pays : -c; if (f > 0) { keep(w.last, { f: 100 * f, bad: growth(b.p, b.pays, f) < 0 }, 30); r.emit('pay', { road: b.g % 40, late: !won }) } if (g.purse < 1) { w.broke++; g.round = b.round; done(g, b.g) } close(); return won;
        },
      };
    },
    unit: 'rounds until the middle purse has doubled ten times', score: r => { const w = r.world, d = Math.log2(Math.max(1e-9, middle(w.guests.map((g: Guest) => g.purse))) / w.START); return d > .1 ? Math.round(10 * w.R / d) : 99999 },
    view: r => { const w = r.world; return [
      { kind: 'bars', label: `Each purse, in doublings since the start. Line: the goal. Red: broke, ${w.broke} so far`, v: w.guests.map((g: Guest) => round(Math.log2(Math.max(g.purse, .5) / w.START), 1)), limit: Math.log2(w.GOAL / w.START), bad: w.guests.flatMap((g: Guest, i: number) => g.purse < 1 ? [i] : []) },
      { kind: 'line', label: 'Doublings of the purse in the middle. Dashed: of the average purse', v: w.hist.v.slice(), v2: w.hist.v2.slice() },
      { kind: 'bars', label: 'Percent of the purse on the last bets. Red: over many rounds, this shrinks a purse', v: w.last.map((x: any) => Math.round(x.f)), max: 50, bad: w.last.flatMap((x: any, i: number) => x.bad ? [i] : []) },
    ] },
    hints: ['Look at the second panel. The dashed line is the average of all purses, the bright one is the purse in the middle. One can climb while the other falls. Whose evening do you see in the average?',
      'A purse of 100 wins half of itself, then loses half of itself. How much is left? Now take a bet that is won 6 times out of 10 and pays 1 for 1. Try some shares of the purse on paper: what do 6 wins and 4 losses do to it, multiplied together?',
      'Coins are multiplied, not added. So look for the share f that makes the average of log(purse) grow fastest: chance * log(1 + pays * f) + (1 - chance) * log(1 - f). For one share the growth is best, and at about twice that share it is gone. When this works at Midnight and fails in the rush, look at bet.tries. What does a record of 5 wins in 5 tries really tell you, if most of the games in this house are nearly fair?',
      'fair = 1 / (1 + bet.pays)      # the chance of a fair game\nchance = ...                   # the record, mixed with some\n                               # imagined tries of a fair game\nshare = ...                    # the f with the best growth.\n                               # There is a short formula:\n                               # what you win on average per coin,\n                               # divided by bet.pays\nif share > 0:\n    stake(bet, bet.purse * share)\n# not sure about the chance? Less is safer than more'],
    card: { name: 'The Kelly criterion, and why people take half of it', plain: 'When every bet is a share of what you have, stake edge / odds of your purse. At about twice that share the growth is gone, and far beyond it you lose nearly for certain, even with good bets. If the edge is only an estimate, stake less.', work: 'Position sizing is half of trading. Full Kelly has wild swings, and an estimate that is too high costs more than one that is too low, so many people use half: about three quarters of the growth for half of the swings. Mixing a thin record with what is usual is called shrinkage. The best-looking records are often the luckiest ones. Tonight is kinder than the world: luck was shared out evenly over each evening, every game stood alone, nothing cost a fee, and the edges were huge. Real bets lose together, just when it hurts most. This is a game about arithmetic, not advice about money.', practise: 'Write twenty lines of Python: 1,000 purses, a coin that wins 60 of 100 times, 300 rounds. Print the average and the middle purse for shares of 10, 20, 40 and 60 percent', say: 'A coin wins 60 percent of the time and pays 1 for 1. How much of your money do you bet, and why not all of it, although that has the highest expected value?', twist: 'Two good games are played at the same moment, and they always win and lose together. What is the right share for each of them?' },
    found: ['The last guest counts the coins twice and goes out singing. Delphine does not look unhappy. "The house does not need them to lose," she says. "It only needs them to bet too much."',
      'Above the stairs hangs a purse nailed to a board. The label says: "1 night. 14 good bets. All of it on each. He won 13."'],
  },
  {
    id: 'what-you-know-now', place: 'network', storm: .4, words: ['Judged right', 'Wrong or late', 'Not judged yet'],
    title: 'What you know now', job: 'Say which wheels are bent', need: [.7, .9, .975], sizes: ['16 wheels', '120 wheels, 2 clerks', '600 wheels, 3 clerks'], par: 26974,
    brief: ['Guests bring Delphine wheels that they have lost money on. On a fair wheel, red comes 5 times out of 10. On a bent one, 7 out of 10. "Tell me which are bent," she says. "If you are sure 95 times out of 100, that is enough for me. There is a queue."',
      'wheel.before says how likely it was before anybody looked, because Delphine knows the makers. 0.02 means that 2 of 100 wheels from this maker are bent. A spin costs time, and wheels keep coming. Judge each one before wheel.due. Nobody can be right every time.',
      'Some wheels come with notes from her clerks. Alda watches for one night and writes down every spin. Cato writes a line for each red until his card is full, and nothing for a black. He says that black is not news. Bruno watches for note.nights nights, and hands in only the night with the most reds. All three are honest.'], calls: [
      ['is_open()', 'free', 'True while wheels are still coming or not judged'],
      ['next_wheel()', '2 ticks', 'Sleeps until a wheel comes. It has .id, .before, .notes and .due'],
      ['wheel.notes', 'part of a wheel', "A tuple of notes, perhaps empty. note.clerk is 'Alda', 'Cato' (from Midnight on) or 'Bruno' (in the rush). note.reds of note.spins spins were red. note.nights is 1, or the number of nights Bruno chose from"],
      ['spin(wheel)', '15 ticks', 'Spin it once. True for red, False for black'],
      ['say_bent(wheel)', '5 ticks', 'Your verdict: red comes 7 times out of 10'], ['say_fair(wheel)', '5 ticks', 'Your verdict: red comes 5 times out of 10'],
    ],
    start: `# Spin each wheel and add the clerks' notes. More than 6 reds in 10 looks bent.
while is_open():
    wheel = next_wheel()
    reds = spins = 0
    for note in wheel.notes:
        reds += note.reds
        spins += note.spins
    for _ in range(20):
        reds += spin(wheel)
        spins += 1
    if reds / spins > 0.6:
        say_bent(wheel)
    else:
        say_fair(wheel)
`,
    setup(r, w) {
      const n = [16, 120, 600][w], G = [600, 210, 122][w], wheels: Wheel[] = []; let t = 0;
      const makers = shuffle(Array.from({ length: n }, (_, i) => (w ? [.01, .01, .01, .01, .01, .02, .02, .5, .5, .5] : [.5, .5, .3, .5])[i % (w ? 10 : 4)]), r.rnd);
      for (let i = 0; i < n; i++) {
        const before = makers[i], bent = r.rnd() < before, p = RED[+bent], notes: Note[] = [], reds = (k: number) => { let c = 0; for (let j = 0; j < k; j++) if (r.rnd() < p) c++; return c };
        // The clerks mostly watch wheels from makers with a bad name.
        for (let k = !w ? whole(r, 0, 1) : before < .1 ? whole(r, 0, 1) : whole(r, 1, w + 1); k > 0; k--) { const clerk = pick(r, [['Alda'], ['Alda', 'Alda', 'Cato'], ['Alda', 'Alda', 'Bruno', 'Bruno', 'Cato']][w]); if (clerk === 'Cato') { const c = whole(r, 6, 14); notes.push({ clerk, reds: c, spins: c, nights: 1 }) } else { const m = w ? whole(r, 14, 26) : whole(r, 8, 16), nights = clerk === 'Bruno' ? whole(r, 10, 40) : 1; notes.push({ clerk, reds: Math.max(...Array.from({ length: nights }, () => reds(m))), spins: m, nights }) } }
        const odds = Math.log(before / (1 - before)) + notes.reduce((a, x) => a + Math.log(weight(x)), 0), h = new Host('wheel', { id: i + 1, before: new Flt(before), notes: new Tuple(notes.map(x => new Host('note', { ...x }))), due: Math.round(t + 13000) });
        wheels.push({ h, id: i + 1, bent, before, notes, due: Math.round(t + 13000), at: Math.round(t), odds, spins: 0, over: false }); t += G * .5 + gap(r, G * .5);
      }
      const MAKERS = [...new Set(makers)].sort((a, b) => a - b), HAVE = ['no notes', 'Alda', 'Bruno', 'Cato'].filter((_, i) => w === 2 || i < 2 || (w && i === 3));
      r.world = { wheels, next: 0, by: new Map<Val, Wheel>(wheels.map(x => [x.h, x])), cur: null, line: [] as number[], HAVE, wrong: HAVE.map(() => 0), late: 0, MAKERS, seen: MAKERS.map(() => 0), spun: MAKERS.map(() => 0) }; r.total = n; r.dawn = Math.round(t * 1.5 + 12000);
    },
    api: r => {
      const w = r.world;
      const say = (h: Val, bent: boolean) => {
        const x = real<Wheel>(w.by, h, bent ? 'say_bent' : 'say_fair', 'a wheel from next_wheel()'); if (x.over) raise('ValueError', `wheel ${x.id} is already judged`); r.spend(5); x.over = true; const late = r.vm.now > x.due, right = bent === x.bent, sure = Math.round(percent(x.odds));
        const have = x.notes.length ? [...new Set(x.notes.map(n => n.clerk))] : ['no notes']; for (const c of have) if (!right) w.wrong[w.HAVE.indexOf(c)]++; if (late) w.late++; const m = w.MAKERS.indexOf(x.before); w.seen[m]++; w.spun[m] += x.spins;
        if (!right) { r.lost++; r.blame(`wheel ${x.id} was called ${bent ? 'bent' : 'fair'}, and it is ${x.bent ? 'bent' : 'fair'}. All you had seen, read the right way, made it ${sure} percent likely to be bent`); r.emit('lost', { road: x.id % 40 }) } else if (late) { r.late++; r.blame(`wheel ${x.id} was judged ${r.vm.now - x.due} ticks too late`); r.emit('send', { road: x.id % 40, late: true }) } else { r.good++; r.emit('send', { road: x.id % 40, late: false }) } return null;
      };
      return {
        next_wheel: () => { const x: Wheel | undefined = w.wheels[w.next]; if (!x) { r.spend(2); const n = w.wheels.filter((y: Wheel) => !y.over).length; return raise('RuntimeError', `no more wheels will come tonight. ${n} of them ${n === 1 ? 'is' : 'are'} not judged yet`) } rest(r, x.at); r.spend(2); w.next++; w.cur = x; w.line = [percent(x.odds)]; r.emit('arrive', { id: x.id }); return x.h },
        spin: (_v, [h]) => { const x = real<Wheel>(w.by, h, 'spin', 'a wheel from next_wheel()'); if (x.over) raise('ValueError', `wheel ${x.id} is already judged and back with its owner`); r.spend(15); const red = r.rnd() < RED[+x.bent]; x.spins++; x.odds += Math.log(red ? RED[1] / RED[0] : (1 - RED[1]) / (1 - RED[0])); if (w.cur !== x) { w.cur = x; w.line = [] } keep(w.line, percent(x.odds), 78); return red },
        say_bent: (_v, [h]) => say(h, true), say_fair: (_v, [h]) => say(h, false),
      };
    },
    view: r => { const w = r.world, c: Wheel | null = w.cur; return [
      { kind: 'line', label: c ? `Wheel ${c.id}: how likely it is bent, in percent, after every note and spin` : 'No wheel yet', v: w.line.map((x: number) => round(x, 1)), max: 100 },
      { kind: 'bars', label: 'Wrong verdicts, by whose notes were there, and late ones', v: [...w.wrong, w.late], names: [...w.HAVE, 'too late'], max: 5, bad: [...w.wrong, w.late].flatMap((x: number, i: number) => x ? [i] : []) },
      { kind: 'bars', label: "Spins for each wheel, by how many of this maker's wheels are bent", v: w.MAKERS.map((m: number, i: number) => w.seen[i] ? round(w.spun[i] / w.seen[i], 1) : 0), names: w.MAKERS.map((m: number) => `${Math.round(m * 100)} of 100`), max: 20 },
    ] },
    hints: ['The second panel shows whose notes were there when you were wrong. The third shows how many spins you spend on wheels from honest makers and from crooked ones. Should both take the same time?',
      'Eight reds in ten: how much more often does a bent wheel do that than a fair one? Now the same question for a full card from Cato. Can you find any wheel at all that would not give him a full card? And if you throw dice for thirty nights and show me only the best night, how good will it look?',
      'Keep one number for each wheel: how likely it is that it is bent. Begin with wheel.before. Each spin and each note multiplies the odds, p / (1 - p), by one factor: the chance to see this if it is bent, divided by the chance to see it if it is fair. "To see this" includes how it came to you. For the best of many nights: no night was above it, and not all were below it. Stop spinning when the number is close enough to 0 or 1.',
      'odds = log(wheel.before / (1 - wheel.before))\nfor note in wheel.notes:\n    odds += weight(note)\nwhile -LIMIT < odds < LIMIT:\n    odds += log(0.7 / 0.5) if spin(wheel) else log(...)\n# more than 0: bent. Less than 0: fair\n# a big LIMIT is right more often, and slower\n\ndef weight(note):\n    # Alda:  every red and every black counts like a spin\n    # Cato:  what would he hand in for a fair wheel?\n    # Bruno: log(best(0.7) / best(0.5)), where best(p) is\n    #   at_most(reds, p) ** nights - at_most(reds - 1, p) ** nights'],
    card: { name: 'Bayes, sequential testing and selection effects', plain: 'Start with what is usual, then multiply the odds by how much better one story explains what you saw than the other. Ask how the evidence was chosen before you count it. Stop looking when more would not change your mind.', work: 'Adding up log-odds and stopping at a limit is the sequential probability ratio test. On average it needs far fewer looks than a fixed number, in factories, in drug trials and in online experiments. Bruno is everywhere: a strategy that was the best of a thousand, a fund that is still alive, a photo from the one good day. The numbers are true and the picture is false. Simplified here: only two kinds of wheel, both known exactly, and clerks who tell you how they chose. In real life you have to ask.', practise: 'Simulate three doors with one prize, in two ways: a host who knows and always opens an empty door, and a host who opens one at random and happens to find nothing. Count how often it helps to change your door', say: 'One coin in 1,000 has two heads. You pick a coin and throw ten heads in a row. How likely is it that you hold that coin?', twist: 'A guest offers to sell you his wheel for a low price. He has played on it for a year. What does the offer itself tell you?' },
    found: ['Delphine reads your list and rolls the bent wheels behind the stove. "Bruno is not a liar," she says. "He only wants me to be pleased. That is more expensive."',
      'In the drawer lies a card from Cato, full to the last line. On the back somebody wrote: "And how many blacks?" There is no answer.'],
  },
  {
    id: 'walk-home', place: 'river', storm: .55, words: ['Home', 'In the water', 'Still inside'], bad: r => r.lost,
    title: 'The walk home', job: 'Give the lamps to those who need them', need: [.7, .88, .95], sizes: ['6 evenings, 6 guests each', '20 evenings, 8 guests each', '60 evenings, 12 guests each'], par: 15,
    brief: ['Behind the dice house a long pier leads along the water, and all guests go home that way. At door 0 there are no planks, only water. At door guest.home there is a warm kitchen. The guests have had a good evening. Each step goes one door on toward home, or one door back.',
      'guest.lean is the chance that a step goes toward home. With the wind in the back it is more than 0.5. A guest walks until he is home or in the water. The water is cold and not deep, but Delphine has to pay for dry clothes.',
      'Each evening you have a few lamps. A guest with a lamp gets home for certain. Give them to those who need them most, then open the door before evening.due. If you are late, the guests open it themselves.'], calls: [
      ['is_open()', 'free', 'True while evenings are still to come'],
      ['next_evening()', '2 ticks', 'Sleeps until the guests want to leave. It has .guests (a tuple), .lamps (how many are left) and .due'],
      ['guest.at, guest.home', 'part of a guest', 'The door where he starts, and the door where he lives. Door 0 is the water'],
      ['guest.lean', 'part of a guest', 'The chance that a step goes toward home'],
      ['guest.stride', 'part of a guest', "'one': every step is one door long. 'any' (from Midnight on): he picks any length, never past either end, and then goes that far forward or back, both equally likely"],
      ['guest.inn', 'part of a guest', 'Only in the rush, otherwise None. The door of an inn. Each time he stands there, he goes in with the chance guest.thirst and comes out at door guest.back. If he does not go in, he takes a normal step'],
      ['give_lamp(guest)', '5 ticks', 'This guest gets home'], ['open_door(evening)', '5 ticks', 'Let them all go'],
      ['watch(guest)', '1 tick for each step', 'Think one walk through to the end. True: home. False: water. None: it took until evening.due'],
    ],
    start: `# Whoever stands closest to the water gets a lamp.
while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=lambda guest: guest.at)
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)
`,
    setup(r, w) {
      const E = [6, 20, 60][w], K = [6, 8, 12][w], L = [2, 3, 4][w], G = [20000, 30000, 60000][w], evenings: Evening[] = []; let id = 0, t = 0;
      const make = (kind: string): any => {
        const f = { lean: .5, stride: 'one', inn: 0, back: 0, thirst: 0, at: 0, home: 0 };
        if (kind === 'wind') { f.home = whole(r, 20, [0, 120, 900][w]); f.lean = round(.5 + (r.rnd() < .5 ? -1 : 1) * pick(r, [.01, .02, .03, .05, .08]), 2) } else if (kind === 'inn') { f.home = whole(r, 8, 16); f.lean = pick(r, [.5, .55, .6, .65]); f.inn = whole(r, 2, f.home - 2); do f.back = whole(r, 1, f.home - 1); while (f.back === f.inn); f.thirst = pick(r, [.3, .5, .7]) } else { f.home = w ? whole(r, 20, [0, 120, 900][w]) : 20; if (kind === 'any') f.stride = 'any' }
        f.at = whole(r, 1, f.home - 1); if (kind === 'wind' && r.rnd() < .5) f.at = r.rnd() < .5 ? whole(r, 2, 20) : f.home - whole(r, 1, 18); return f;
      };
      for (let e = 0; e < E; e++) {
        const ws: Walker[] = [];
        for (let i = 0; i < K; i++) { const need = i < L, kind = pick(r, [['fair'], ['fair', 'wind', 'wind', 'any'], ['wind', 'wind', 'fair', 'any', 'inn', 'inn']][w]), trap = w > 0 && r.rnd() < .7, west = r.rnd() < .5; let f: any, d = 0;
          // A trap looks safe and is not, or the other way round: judged by the distance alone, by the wind alone, or without the inn.
          do { f = make(kind); d = danger(f) } while ((need ? d < (w ? .7 : .6) : d > (w ? .05 : .3)) || trap && (kind === 'inn' ? Math.abs(danger({ ...f, inn: 0 }) - d) < .4 : kind === 'wind' && (!need && west ? f.lean > .5 : Math.abs(1 - f.at / f.home - d) < .4))); ws.push({ ...f, danger: d, u: r.rnd(), lamp: false, fell: false, h: null as any, id: ++id }) }
        shuffle(ws, r.rnd); for (const x of ws) x.h = new Host('guest', { id: x.id, name: pick(r, NAMES), at: x.at, home: x.home, lean: new Flt(x.lean), stride: x.stride, inn: x.inn || null, back: x.back || null, thirst: new Flt(x.thirst) });
        evenings.push({ h: new Host('evening', { id: e + 1, guests: new Tuple(ws.map(x => x.h)), lamps: L, due: Math.round(t + G * 1.5) }), id: e, at: Math.round(t), due: Math.round(t + G * 1.5), w: ws, lamps: L, left: L, over: false }); t += G;
      }
      r.world = { evenings, next: 0, cur: null, by: new Map<Val, Evening>(evenings.map(e => [e.h, e])), who: new Map<Val, { x: Walker; e: Evening }>(evenings.flatMap(e => e.w.map(x => [x.h, { x, e }]))), wet: Array([1, 4, 5][w]).fill(0), done: null }; r.total = E * K; r.dawn = Math.round(t + G * 3);
    },
    api: r => {
      const w = r.world;
      const open = (e: Evening) => { if (e.over) return; e.over = true; e.h.at.lamps = 0; w.done = e; for (const x of e.w) { x.fell = !x.lamp && x.u < x.danger; if (x.fell) { r.lost++; w.wet[way(x)]++; if (x.danger > .4) r.blame(`guest ${x.id} walked without a lamp and fell into the water. The chance of that was ${Math.round(100 * x.danger)} percent`); r.emit('lost', { road: x.id % 40 }) } else { r.good++; r.emit('send', { road: x.id % 40, late: false }) } } };
      const look = () => { for (const e of w.evenings) if (!e.over && r.vm.now > e.due) { r.blame(`evening ${e.id + 1} waited too long. The guests opened the door themselves`); open(e) } };
      const guest = (h: Val, f: string) => real<{ x: Walker; e: Evening }>(w.who, h, f, 'a guest from evening.guests');
      return {
        next_evening: () => { const e: Evening | undefined = w.evenings[w.next]; if (!e) { r.spend(2); return raise('RuntimeError', 'no more evenings. Call open_door() for the last one') } if (w.next && !w.evenings[w.next - 1].over) open(w.evenings[w.next - 1]); rest(r, e.at); r.spend(2); w.next++; w.cur = e; look(); return e.h },
        give_lamp: (_v, [h]) => { const { x, e } = guest(h, 'give_lamp'); r.spend(5); look(); if (e.over) raise('ValueError', `guest ${x.id} has already left`); if (x.lamp) return null; if (!e.left) raise('RuntimeError', `all ${e.lamps} lamps of this evening are given away`); e.left--; e.h.at.lamps = e.left; x.lamp = true; r.emit('light', { road: x.id % 40 }); return null },
        open_door: (_v, [h]) => { const e = real<Evening>(w.by, h, 'open_door', 'an evening from next_evening()'); r.spend(5); look(); open(e); return null },
        watch: (_v, [h]) => {
          const { x, e } = guest(h, 'watch'); let at = x.at, n = 0; const most = Math.max(0, e.due - r.vm.now) + 1;
          while (at > 0 && at < x.home && n < most) { n++; if (x.stride === 'any') { const d = whole(r, 1, Math.min(at, x.home - at)); at += r.rnd() < .5 ? d : -d } else if (at === x.inn && r.rnd() < x.thirst) at = x.back; else at += r.rnd() < x.lean ? 1 : -1 }
          r.spend(n); look(); return at >= x.home ? true : at <= 0 ? false : null;
        },
      };
    },
    unit: 'guests in the water', score: r => r.lost,
    view: r => {
      const w = r.world, e: Evening | null = w.cur, PIER = 32, d: Evening | null = w.done, grid: number[] = [], spot = (g: Walker, x: number) => Math.min(PIER - 2, Math.max(1, Math.round(x / g.home * (PIER - 1))));
      for (const g of e?.w ?? []) { const row = Array(PIER).fill(0); row[0] = 5; row[PIER - 1] = 1; if (g.inn) row[spot(g, g.inn)] = 1; row[spot(g, g.at)] = g.lamp ? 4 : g.fell ? 3 : 2; grid.push(...row) }
      return [
        { kind: 'grid', label: 'The pier: water left, home right. A row for each guest. Blue: lamp. Red: fell. Grey: an inn', w: PIER, v: grid },
        { kind: 'bars', label: d ? `Evening ${d.id + 1}: how likely each one was to fall, in percent. Arrow: lamp. Red: fell` : 'Nobody has left yet', v: d ? d.w.map(g => Math.round(100 * g.danger)) : [], names: d ? d.w.map(name) : [], max: 100, mark: d ? d.w.flatMap((g, i) => g.lamp ? [i] : []) : [], bad: d ? d.w.flatMap((g, i) => g.fell ? [i] : []) : [] },
        { kind: 'bars', label: 'Guests in the water so far, by what kind of way they had', v: w.wet.slice(), names: WAYS.slice(0, [1, 4, 5][r.wave]), max: 10, bad: w.wet.flatMap((x: number, i: number) => x ? [i] : []) },
      ];
    },
    hints: ['Look at the bars in the second panel after a door was opened. They show how likely each guest was to fall. The high ones without a lamp did not always stand near the water. What does the name under such a bar say?',
      'Watching takes for ever on a long pier: to get 100 doors away by chance takes about 100 times 100 steps. So think about one door instead. If you knew the chances of the two doors beside it, what would the chance of this door be?',
      'Water has the chance 0 and home has the chance 1. Each door between them is an average of the doors it can lead to. That is one equation for each door. Without wind the answer is a straight line, for steps of any length. With wind, each door adds a bit more or less than the one before, always by the same factor (1 - lean) / lean. An inn is only a door with one more neighbour.',
      'def home_first(guest):\n    # no wind: ...\n    # wind: r = (1 - guest.lean) / guest.lean\n    #   the gaps between the doors are 1, r, r*r, ...\n    #   add up the gaps below guest.at,\n    #   divide by all the gaps up to guest.home\n    # inn: keep a list with one chance for each door and let\n    #   every door ask its neighbours, again and again,\n    #   until nothing changes any more\n\nguests = sorted(evening.guests, key=home_first)\n# lamps for the first evening.lamps of them'],
    card: { name: 'Random walks: gambler\'s ruin, martingales and Markov chains', plain: 'Ask what each place is worth in terms of the places it leads to, and solve that. In a fair game nobody can change the average by choosing when to stop or how big to step, so the chance is a straight line. A very small lean, repeated often, decides everything.', work: 'With a lean of 0.49 a guest at door 300 of 400 gets home 2 times in 100, and without wind 75 times. That is how a casino lives: a small edge, many steps. The same equations give the chance that a queue runs full, that a trading account hits its limit, or that an order at the front of the book is filled before the price moves. The guest with steps of any length is a martingale, and the rule behind his straight line is optional stopping. The famous system of doubling after each loss is such a walk too: many small wins, and one evening that takes them all back. Real prices are not so kind. Their steps have fat tails and change their size.', practise: 'LeetCode 688 Knight Probability in Chessboard, 837 New 21 Game, 1227 Airplane Seat Assignment Probability', say: 'You have 20 coins and bet 1 coin at a time on a fair coin until you have 100 or nothing. What is the chance to reach 100, and how many throws does it take on average?', twist: 'You throw a coin until you see heads, heads, tails. A friend waits for heads, tails, heads. Both are equally likely in three throws. Who waits longer on average? Draw the places and find out.' },
    found: ['The last lamp goes along the pier and turns in at a door. Delphine counts the wet coats behind the stove and nods. "Fewer than ever," she says. "I will have to learn to sleep at night."',
      'At the end of the pier somebody has cut a line into the rail at every hundredth door. The lines go on further than the pier does.'],
  },
];
