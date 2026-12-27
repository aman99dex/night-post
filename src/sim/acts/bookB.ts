import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { NAMES, shuffle, py, int, Flt, Host } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** A draw from the bell curve, middle 0 and spread 1. */
const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? '' : 's'}`;

// ---- without a ripple ----
/** One load to sell in one day. vol: what the others trade in each minute. clean: the price if you had never come. */
type Load = { crates: number; left: number; falls: number; allowed: number; goods: string; vol: number[]; clean: number[]; seen: number[]; mine: number[]; ripple: number; push: number; wait: number; paid: number[]; done: boolean; pct: number };
/** The least a load can cost if you knew the whole day before: sell in minute t the share max(0, (top - falls * t) / (2 * PUSH)) of the trade. */
const ideal = (vol: number[], crates: number, falls: number, PUSH: number) => {
  let lo = 0, hi = 1e6; const sold = (top: number) => vol.reduce((n, v, t) => n + v * Math.max(0, top - falls * t) / (2 * PUSH), 0); for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (sold(m) < crates) lo = m; else hi = m }
  return vol.reduce((n, v, t) => { const s = Math.max(0, hi - falls * t) / (2 * PUSH); return n + v * s * (PUSH * s + falls * t) }, 0) / crates;
};

// ---- before it leaves ----
/** The true state of one trading desk. buys, sells: the open size on each side. dead: it had to be stopped, and why. */
type Desk = { name: string; pos: number; buys: number; sells: number; cash: number; price: number; times: number[]; ids: Set<number>; dead: string; killed: boolean; after: number; over: boolean; ran: boolean };
type Ord = { h: Host; d: Desk; id: number; buy: boolean; size: number; price: number; at: number; fills: [number, number][]; done: number; open: number };
/** kind 0: an order asks to leave, 1: a part of it was traded, 2: the rest of it was taken back, 3: a new price. */
type Step = { at: number; k: number; o?: Ord; n?: number; d: Desk; p?: number };
const LIMIT = 500, MAX_SIZE = 50, COLLAR = 40, MAX_LOSS = 10000, RATE = 20, SECOND = 1000, WAIT = 2500;
const money = (d: Desk) => d.cash + d.pos * d.price;
const put = <T extends { at: number }>(q: T[], x: T) => { let i = q.length; while (i && q[i - 1].at > x.at) i--; q.splice(i, 0, x) };

// ---- they move together ----
/** Two goods. gap: how far A is from what B says, by the relation of the first day. x, y: pieces held of A and B. fromGap, fromMarket, costs: where the money came from. */
type Pair = { h: Host; a: number[]; b: number[]; beta: number[]; gap: number[]; x: number; y: number; money: number[]; fromGap: number; fromMarket: number; costs: number; shut: boolean; broke: number; best: number; held: number[] };
const PAST = 240, DROP = 20000;

// ---- the opening bell ----
type Rest = { id: number; buy: boolean; price: number; size: number; at: number };
/** One thing that happens at the exchange. k: 0 the book changed, 1 a taker comes, 2 a minute is checked, 3 the bell, 4 trading starts, 5 the day is over. best: the true book after it: bid, ask, and since when each of them stands. */
type Tape = { at: number; k: number; best?: [number, number, number, number]; buy?: boolean; size?: number; reach?: number; fair?: number; day: number; price?: number };
type Quote = { bid: number | null; bids: number; ask: number | null; asks: number; sinceB: number; sinceA: number };
const CAP = 100, WIDE = 8, LEAST = 5, FAST = 500, MINUTE = 3000;
/** The price at which the most pieces change hands. Ties: the smallest rest, then the lowest price. */
const uncross = (book: Iterable<Rest>) => { const a = [...book]; let best = [0, 0, 0]; for (const p of [...new Set(a.map(o => o.price))].sort((x, y) => x - y)) { let b = 0, s = 0; for (const o of a) if (o.buy) { if (o.price >= p) b += o.size } else if (o.price <= p) s += o.size; const v = Math.min(b, s), rest = Math.abs(b - s); if (v > best[1] || v === best[1] && rest < best[2]) best = [p, v, rest] } return best };

export const bookB: Night[] = [
  {
    id: 'without-a-ripple', place: 'river', storm: .2, words: ['Sold well', 'Sold badly', 'Still to sell'],
    title: 'Without a ripple', job: 'Sell every load without pushing the price down', need: [1, .9, .9], sizes: ['3 loads, 30 minutes each', '10 loads, 60 minutes each', '20 loads, 78 minutes each'], par: 6153,
    brief: ['Ships bring large loads to Lowmere, and Viggo Stahl promised to sell them. One load has one day. The trouble is that everybody at the exchange can see a big seller, and then the price runs away from him. If your crates are a share s of what the others trade in that minute, you push the price down by about 200 * s ticks. Half of that push is gone one minute later. (On these nights prices count in ticks too: the smallest step a price can make.)', 'All in all, if you keep a steady share s, each crate loses about PUSH * s ticks. USUAL shows how much the others trade in each minute of a normal day. Today is never quite normal: when a ship full of buyers comes in, the trade is many times larger for some minutes, and nobody tells you before.', 'Fish and fruit do not keep. Their price also falls by minute.falls ticks in every minute that you wait, whatever you do. For each load the house counts both losses together, per crate, and minute.allowed is the most it accepts. Crates that are left when the day ends are thrown on the market at the bell, when only half of the buyers are still there.'], calls: [
      ['is_open()', 'free', 'True until every load is sold'],
      ['next_minute()', '1 tick', 'Go to the next minute and get it: .number (from 0), .load, .goods, .crates (the whole load), .left, .last_trade (crates the others traded in the minute before, None in minute 0), .falls, .allowed, .price. When a load is sold, the next minute is minute 0 of the next load'],
      ['sell(crates)', '1 tick', 'Sell this many crates in this minute. Returns the price you got for each'],
      ['DAY', 'free', 'How many minutes a day has'],
      ['USUAL', 'free', 'A list: how many crates the others trade in each minute of a normal day'],
      ['PUSH', 'free', '300. A steady share s of the trade costs about PUSH * s ticks for each crate'],
    ],
    start: `# Sells the same number of crates in every minute, and is done just before the bell.
while is_open():
    m = next_minute()
    minutes_left = DAY - m.number
    sell(m.left // minutes_left)
`,
    setup(r, w) {
      const DAY = [30, 60, 78][w], n = [3, 10, 20][w], PUSH = 300, usual = Array.from({ length: DAY }, (_, t) => { const x = 2 * t / (DAY - 1) - 1; return w ? Math.round(400 + 1500 * x * x * x * x + (x > 0 ? 500 * x * x : 0)) : 1000 }), all = usual.reduce((a, b) => a + b);
      const loads: Load[] = Array.from({ length: n }, (_, i) => {
        const level = w ? .7 + r.rnd() * .5 : .9 + r.rnd() * .2, vol = usual.map(u => u * level * (w ? .75 + r.rnd() * .5 : .9 + r.rnd() * .2)), falls = w && i % 5 % 2 ? [0, 4, 6][w] * (.6 + r.rnd() * .8) : 0;
        if (w) for (let k = 0, m = w === 1 ? 1 : 2; k < m; k++) { const len = 6 + Math.floor(r.rnd() * 5), at = Math.floor(DAY * ((k + .15 + r.rnd() * .6) / m)); for (let t = at; t < Math.min(DAY, at + len); t++) vol[t] = (900 + 900 * r.rnd() + 2600) } // a ship full of buyers
        for (let t = 0; t < DAY; t++) vol[t] = Math.round(vol[t]); const crates = Math.round(all * (.08 + r.rnd() * .06)), rot = Math.round(falls * 10) / 10; let p = 1500 + Math.floor(r.rnd() * 1000); const clean = vol.map((_, t) => { p += bell(r) * 4; return Math.round(p - rot * t) });
        return { crates, left: crates, falls: rot, allowed: Math.ceil(ideal(vol, crates, rot, PUSH) * [1.3, 1.45, 1.5][w] + 1), goods: rot ? pick(r, ['herring', 'oysters', 'plums']) : pick(r, ['lamp oil', 'rope', 'salt']), vol, clean, seen: [], mine: Array(DAY).fill(0), ripple: 0, push: 0, wait: 0, paid: Array(DAY).fill(0), done: false, pct: 0 };
      });
      r.world = { DAY, PUSH, usual, loads, i: 0, t: -1, sum: 0 }; r.total = n; r.dawn = n * DAY * 6000;
    },
    consts: r => ({ DAY: r.world.DAY, USUAL: py(r.world.usual), PUSH: r.world.PUSH }),
    api: r => {
      const w = () => r.world, now = (): Load => w().loads[w().i];
      const part = (l: Load, n: number, vol: number) => { const s = n / vol; const push = l.ripple + w().PUSH * s / 3, was = l.paid[w().t] * l.mine[w().t]; l.push += n * push; l.wait += n * l.falls * w().t; l.paid[w().t] = (was + n * (push + l.falls * w().t)) / (l.mine[w().t] + n); const got = l.clean[w().t] - l.ripple - w().PUSH * s / 3; l.ripple += w().PUSH * s * 2 / 3; l.mine[w().t] += n; l.left -= n; return Math.max(1, Math.round(got)) };
      const close = (l: Load) => {
        const late = l.left; if (late) part(l, late, l.vol[w().t] / 2); l.done = true; const a = Math.round(l.push / l.crates), b = Math.round(l.wait / l.crates), c = (l.push + l.wait) / l.crates; l.pct = Math.round(100 * c / l.allowed); w().sum += c;
        if (c <= l.allowed) { r.good++; r.emit('send', { road: w().i, late: false }) } else { r.lost++; r.blame(`load ${w().i + 1} (${l.goods}) lost ${Math.round(c)} ticks on each crate, and ${l.allowed} was allowed. ${late > l.crates / 20 ? `${late} crates were still there at the bell` : b > a ? `${b} of it was lost by waiting while the price fell` : `${a} of it was your own push`}`); r.emit('lost', { road: w().i }) }
      };
      return {
        next_minute: () => {
          r.spend(1); let l = now(); if (w().t >= 0) l.seen.push(l.vol[w().t]);
          if (l.done || w().t === w().DAY - 1) { if (!l.done) close(l); if (r.left <= 0) return null; w().i++; w().t = -1; l = now() }
          w().t++; l.ripple /= 2; r.waited += 20; r.vm.sleep(20);
          return new Host('minute', { number: w().t, load: w().i + 1, goods: l.goods, crates: l.crates, left: l.left, falls: new Flt(l.falls), allowed: l.allowed, last_trade: w().t ? l.vol[w().t - 1] : null, price: l.clean[w().t] - Math.round(l.ripple) });
        },
        sell: (_v, [x]) => { const n = int(x, 'the number of crates', 0), l = now(); if (w().t < 0) raise('RuntimeError', 'the day has not begun. Call next_minute() first'); r.spend(1); if (n > l.left) raise('ValueError', `only ${l.left} crates are left`); if (!n) return null; const p = part(l, n, l.vol[w().t]); if (!l.left) close(l); return p },
      };
    },
    unit: 'price ticks lost for every 100 crates', score: r => Math.round(100 * r.world.sum / r.total),
    view: r => {
      const w = r.world, l: Load = w.loads[w.i], t = Math.max(0, w.t), upto = t + 1, paid = l.paid.slice(0, upto).map(Math.round);
      return [
        { kind: 'line', label: `Load ${w.i + 1}, ${l.goods}: ticks lost on each crate, minute by minute. Line: the average allowed`, v: paid, limit: l.allowed, max: l.allowed * 2.2 },
        { kind: 'line', label: `Crates traded each minute: the others (upper line) and you (lower). Left: ${l.left} of ${l.crates}`, v: l.vol.slice(0, upto), v2: l.mine.slice(0, upto) },
        { kind: 'bars', label: 'Finished loads: the loss in % of what is allowed. Red: too much', v: w.loads.map((x: Load) => Math.min(300, x.pct)), limit: 100, max: 160, bad: w.loads.flatMap((x: Load, i: number) => x.pct > 100 ? [i] : []), mark: [w.i] },
      ];
    },
    hints: ['Look at the two upper panels together. When the trade of the others gets small and your part of it does not, what happens to your loss?', 'The push depends on your share of the trade, not on the number of crates. So which should stay the same from minute to minute: the crates, or the share? And how do you know the trade of this minute, when you only see the minute before?', 'A steady share needs a guess of all the trade that is still to come: USUAL for the rest of the day, made larger or smaller by how today compares with a normal day so far. For fish the whole day is too long. If you stop after k minutes, one crate loses about PUSH * left / (trade in k minutes) by pushing and falls * k / 2 by waiting. Try every k and take the best.', "from math import ceil\nwhile is_open():\n    m = next_minute()\n    if m.number == 0:\n        seen = usual = 0\n        now = USUAL[0]\n    else:\n        seen += m.last_trade\n        usual += USUAL[m.number - 1]\n        now = m.last_trade\n    pace = ...               # today against a normal day\n    rest = now + ...         # the trade still to come, for k minutes\n    # if m.falls: look for the k with the smallest loss\n    sell(min(m.left, ceil(m.left * now / rest)))"],
    card: { name: 'Execution: VWAP, participation and implementation shortfall', plain: 'A big order moves the price against itself, by its share of the trade. So cut it into pieces that follow the volume, and finish early only when waiting costs more than pushing.', work: 'Equal pieces in time are called TWAP. Pieces that follow the usual volume are VWAP, and a fixed share of the live volume is participation (POV). Implementation shortfall is the price when you decided, minus the price you really got, for the whole order. Here the push grows in a straight line and the house knows the price without you. At work nobody does: the push grows more like a square root, a part of it never comes back, luck hides it on any single order, and fees and fast traders who smell a big seller come on top.', practise: 'Read about the Almgren-Chriss model, then write its schedule for a sale of 100,000 pieces in 13 half hours and compare it with equal pieces', say: 'A client says: my order filled at a better price than VWAP, so it was a good trade. Why can that still be wrong?', twist: 'A program that always sells in the first second of a minute, always the same size, can be recognised. How would you hide it, and what does hiding cost?' },
    found: ['The last crates of oil go to a man who says he saw no big seller all day. Viggo Stahl writes that down. It is the best thing anybody has said to him this year.'],
  },
  {
    id: 'before-it-leaves', place: 'network', storm: .6, words: ['Right answers', 'Wrong or late', 'Still to come'],
    title: 'Before it leaves', job: 'Let the good orders out and keep the bad ones back', need: [1, .98, .98], sizes: ['50 orders, 3 desks', '900 orders, 10 desks', '5,000 orders, 16 desks'], par: 14185,
    brief: ['Many desks trade at the exchange, each with its own goods, and most of them are programs now. "A program can go mad faster than I can stand up," says Viggo Stahl, "and I stand up quickly." So every order passes one small gate, and tonight you are the gate. on_order(order) returns True to let it out, or False to keep it back. An answer after more than 2,500 ticks is late, also when a desk sends a hundred orders at once.', 'An order that is out can be traded at any moment, in parts, or never. And when there is news from the sea, everybody runs to one side: every open buy in the hall may be traded within a second, and not one sell. Even then no desk may hold more than LIMIT pieces, or less than -LIMIT (it may owe pieces).', 'Keep back what looks like a slip of the finger: a size over MAX_SIZE, a buy at more than COLLAR above the last price, a sell at more than COLLAR below it. A desk that hears nothing sends the same order again, with the same id. One id is decided once, so keep every repeat back. Each desk numbers its own orders.', 'Two things mean that a desk has gone mad. Its money (cash plus pieces held at the last price) falls below -MAX_LOSS. Or it sends more than RATE orders, repeats included, within any SECOND. Then call kill(desk) at once. That takes back all its open orders. Nothing of that desk may leave afterwards, but it will go on knocking.'], calls: [
      ['on_order(order)', 'you write this', 'Return True or False. order has .id, .desk, .side (\'buy\' or \'sell\'), .size, .price and .time (the tick it was sent)'],
      ['on_fill(order, size, price)', 'you write this', 'Called when an order that is out was traded, or a part of it. A buy pays size * price, a sell receives it'],
      ['on_done(order)', 'you write this', 'Called when the rest of an order was taken back and can no longer be traded. Not called when all of it was traded'],
      ['on_price(desk, price)', 'you write this', 'Called when the last price of a desk\'s goods changes, and once before its first order'],
      ['kill(desk)', '5 ticks', 'Stop a desk for the rest of the night, by its name. After this only on_order is called for it'],
      ['LIMIT', 'free', '500 pieces, held or owed'], ['MAX_SIZE', 'free', '50 pieces in one order'], ['COLLAR', 'free', '40 price ticks'], ['MAX_LOSS', 'free', '10,000 price ticks of money'], ['RATE', 'free', '20 orders in one second'], ['SECOND', 'free', '1,000 ticks. Compare order.time, not the clock'],
    ],
    driver: 'while _open():\n    _k, _a, _b, _c = _next()\n    if _k == 0:\n        _answer(on_order(_a))\n    elif _k == 1:\n        on_fill(_a, _b, _c)\n    elif _k == 2:\n        on_done(_a)\n    else:\n        on_price(_a, _b)\n    _look()\n',
    start: `# Looks at the size, the price and what the desk holds now.
held = {}
last = {}

def on_order(order):
    if order.size > MAX_SIZE:
        return False
    if abs(order.price - last[order.desk]) > COLLAR:
        return False
    now = held.get(order.desk, 0)
    if order.side == 'buy':
        return now + order.size <= LIMIT
    return now - order.size >= -LIMIT

def on_fill(order, size, price):
    change = size if order.side == 'buy' else -size
    held[order.desk] = held.get(order.desk, 0) + change

def on_done(order):
    pass

def on_price(desk, price):
    last[desk] = price
`,
    setup(r, w) {
      const D = [3, 10, 16][w], T = [40000, 220000, 900000][w], per = [16, 85, 280][w], steps: Step[] = [], names = shuffle(NAMES.slice(), r.rnd).slice(0, D);
      const kinds = [['steady', 'steady', 'steady'], ['steady', 'maker', 'builder', 'maker', 'builder', 'runaway', 'falling', 'steady', 'builder', 'runaway'], ['maker', 'steady', 'builder', 'maker', 'falling', 'builder', 'runaway', 'maker', 'steady', 'builder', 'falling', 'runaway', 'maker', 'builder', 'steady', 'runaway']][w];
      // News from the sea: for one second everybody wants to sell (every open buy is traded), or everybody wants to buy.
      const one = r.rnd() < .5, news = [[], [.62], [.38, .74]][w].map((x, i) => ({ at: Math.floor(T * (x + r.rnd() * .1)), buy: one !== !!i, by: 14 + r.rnd() * 9 }));
      const desks: Desk[] = names.map(name => ({ name, pos: 0, buys: 0, sells: 0, cash: 0, price: 0, times: [], ids: new Set(), dead: '', killed: false, after: 0, over: false, ran: false })); let total = 0;
      desks.forEach((d, i) => {
        const kind = kinds[i], base = 1000 + Math.floor(r.rnd() * 1500), side = r.rnd() < .5 ? 1 : -1, turn = kind === 'falling' ? T * (.35 + r.rnd() * .4) : Infinity, prices: Step[] = []; let p = base, mid = base;
        let heard = 0; for (let t = 0; t < T; t += T / per * (.5 + r.rnd())) { const x = news[heard]; if (x && t > x.at + 950) { heard++; const by = x.buy ? -x.by : x.by; mid += by; p += by; prices.push({ at: x.at + 950, k: 3, d, p: Math.round(p) }) } if (t > turn && Math.abs(mid - base) < 120) mid -= side * 6; p += (mid - p) * .3 + bell(r) * 3; prices.push({ at: Math.floor(t), k: 3, d, p: Math.round(p) }) }
        steps.push(...prices); let id = 0, k = 0; const boom = kind === 'runaway' ? (Math.floor(T * (.2 + r.rnd() * .6) / SECOND) + .55 + r.rnd() * .3) * SECOND : Infinity;
        const order = (t: number, small = false) => {
          while (k + 1 < prices.length && prices[k + 1].at <= t) k++; const last = prices[k].p!, u = r.rnd(), buy = kind === 'builder' || kind === 'falling' ? r.rnd() < (side > 0 ? .85 : .15) : r.rnd() < .5; id++;
          let size = small ? 1 + Math.floor(r.rnd() * 4) : 8 + Math.floor(r.rnd() * 30), price = last + Math.floor(r.rnd() * 9) - 4, dies = r.rnd() < .3;
          if (!small && t > T * .1) { if (u < .015) size = MAX_SIZE * (2 + Math.floor(r.rnd() * 9)); else if (u < .035) price = last + (buy ? 1 : -1) * (COLLAR + 10 + Math.floor(r.rnd() * 300)); else if (u < (w ? .115 : .035)) { price = last - (buy ? 1 : -1) * (COLLAR + 10 + Math.floor(r.rnd() * 200)); dies = true } }
          const life = w ? (kind === 'steady' ? .02 : .12) * T * (.3 + r.rnd() * 1.4) : 300, far = Math.abs(price - last) > COLLAR && dies, a = Math.max(1, Math.floor(size * (.3 + r.rnd() * .4)));
          const o: Ord = { h: new Host('order', { id, desk: d.name, side: buy ? 'buy' : 'sell', size, price, time: Math.floor(t) }), d, id, buy, size, price, at: Math.floor(t), fills: far ? [] : dies ? [[life * .5, a]] : size > 1 ? [[life * .6, a], [life, size - a]] : [[life, size]], done: dies || far ? life : 0, open: size };
          steps.push({ at: o.at, k: 0, o, d }); total++;
          if (w && r.rnd() < .07) { const again = Math.floor(t + 60 + r.rnd() * 3000), h = new Host('order', { ...o.h.at, time: again }); steps.push({ at: again, k: 0, d, o: { ...o, h, at: again } }); total++ }
        };
        for (let j = 0, t = T / per; t < T; j++, t += T / per * (.4 + r.rnd() * 1.2)) { if (t > boom && j < 1e6) { let q = boom; for (let m = 0, M = [0, 45, 120][w]; m < M; m++) order(q += 12 + r.rnd() * 38, true); j = 1e6 } order(t) }
      });
      steps.sort((a, b) => a.at - b.at || b.k - a.k); r.world = { desks, steps, next: 0, live: [] as Step[], cur: desks[0], now: null as Step | null, log: [] as [string, boolean][], news, told: '', knocks: 0, over: 0, ran: 0, by: new Map(desks.map(d => [d.name, d])), wrong: '' }; r.total = total; r.dawn = T + 200000;
    },
    consts: () => ({ LIMIT, MAX_SIZE, COLLAR, MAX_LOSS, RATE, SECOND }),
    api: r => {
      const w = () => r.world;
      const wrong = (why: string) => { r.lost++; w().wrong = why; r.blame(why) };
      return {
        _open: () => r.left > 0,
        _next: vm => {
          for (; ;) {
            const x = w().news[0]; if (x && Math.min(w().steps[w().next]?.at ?? Infinity, w().live[0]?.at ?? Infinity) >= x.at) {
              w().news.shift(); w().told = x.buy ? 'everybody sold' : 'everybody bought'; r.emit('strike'); const hit = new Set<Ord>(w().live.filter((e: Step) => e.o!.buy === x.buy && !e.d.killed && e.o!.open > 0 && !(e.o!.done && !e.o!.fills.length)).map((e: Step) => e.o)); w().live = w().live.filter((e: Step) => !hit.has(e.o!));
              for (const o of hit) put(w().live, { at: Math.max(vm.now, x.at + o.id * 37 % 900), k: 1, o, n: o.open, d: o.d });
            }
            const a: Step | undefined = w().steps[w().next], b: Step | undefined = w().live[0], e = b && (!a || b.at <= a.at) ? (w().live.shift(), b) : (w().next++, a!); if (e.k === 1 || e.k === 2 ? e.d.killed : e.k === 3 && e.d.killed) continue;
            if (e.at > vm.now) { r.waited += e.at - vm.now; vm.sleep(e.at - vm.now) } r.spend(1); w().now = e; const d = w().cur = e.d; let c: Val = null, n: Val = null;
            if (e.k === 0) { d.times.push(e.at); while (d.times[0] <= e.at - SECOND) d.times.shift(); if (d.times.length > RATE && !d.dead) d.dead = `sent ${d.times.length} orders in one second`; return new Tuple([0, e.o!.h, null, null]) }
            if (e.k === 3) { d.price = e.p!; return new Tuple([3, d.name, e.p!, null]) }
            const o = e.o!; if (e.k === 1) { n = e.n!; c = o.price; o.open -= e.n!; if (o.buy) { d.pos += e.n!; d.buys -= e.n!; d.cash -= e.n! * o.price } else { d.pos -= e.n!; d.sells -= e.n!; d.cash += e.n! * o.price } r.emit('pay', { road: w().desks.indexOf(d) }) } else { if (o.buy) d.buys -= o.open; else d.sells -= o.open; o.open = 0 }
            return new Tuple([e.k, o.h, n, c]);
          }
        },
        _look: () => {
          const d: Desk = w().cur, i = w().desks.indexOf(d); if (money(d) < -MAX_LOSS && !d.dead) d.dead = `lost ${Math.round(-money(d))} ticks`;
          if (Math.abs(d.pos) > LIMIT && !d.over) { d.over = true; w().over++; r.blame(`desk ${d.name} holds ${d.pos}, and the limit is ${LIMIT}. Orders that were already out were traded${w().told ? `, and after the news from the sea ${w().told} at once` : ''}`); r.emit('flood', { road: i }) }
          return null;
        },
        _answer: (vm, [x]) => {
          if (typeof x !== 'boolean') raise('TypeError', `on_order() must return True (let it out) or False (keep it back), not ${x === undefined || x === null ? 'None' : typeName(x)}`);
          const e: Step = w().now, o = e.o!, d = e.d, road = w().desks.indexOf(d), known = d.ids.has(o.id), out = x as unknown as boolean, late = vm.now - e.at > WAIT; d.ids.add(o.id);
          const slip = o.buy ? o.price > d.price + COLLAR : o.price < d.price - COLLAR, full = o.buy ? d.pos + d.buys + o.size > LIMIT : d.pos - d.sells - o.size < -LIMIT;
          const why = d.dead ? `desk ${d.name} had to be stopped, because it ${d.dead}` : known ? `this id was already decided` : o.size > MAX_SIZE ? `a size of ${o.size} is over ${MAX_SIZE}` : slip ? `it wants to ${o.buy ? 'buy' : 'sell'} at ${o.price} while the last price is ${d.price}` : full ? `desk ${d.name} holds ${d.pos}, and if ${plural(o.buy ? d.buys : d.sells, 'piece')} in open ${o.buy ? 'buys' : 'sells'} and this one are traded too, it is over ${LIMIT}` : '';
          if (d.dead && !d.killed && ++d.after > 3 && !d.ran) { d.ran = true; w().ran++; r.blame(`desk ${d.name} ${d.dead}, and nobody stopped it`) }
          if (out === !why) { if (late) { r.late++; r.blame(`order ${o.id} of desk ${d.name} waited ${vm.now - e.at} ticks for an answer`); w().wrong = 'too slow' } else r.good++; r.emit('send', { road, late }) } else { wrong(out ? `order ${o.id} of desk ${d.name} was let out, but ${why}` : `order ${o.id} of desk ${d.name} was kept back, but ${d.killed ? 'the desk was stopped for no reason' : 'nothing was wrong with it'}`); r.emit('lost', { road }) }
          w().log.push([out ? 'out' : 'no', out === !why && !late]); if (d.killed && !out) w().knocks++;
          if (out && !d.killed) { const y: Ord = { ...o, open: o.size }; if (o.buy) d.buys += o.size; else d.sells += o.size; for (const [t, n] of o.fills) if (n > 0) put(w().live, { at: Math.max(vm.now, Math.floor(o.at + t)), k: 1, o: y, n, d }); if (o.done) put(w().live, { at: Math.max(vm.now, Math.floor(o.at + o.done)), k: 2, o: y, d }) }
          return null;
        },
        kill: (_v, [x]) => { const d: Desk | undefined = w().by.get(x); if (!d) raise('ValueError', `kill() needs the name of a desk, such as order.desk, not ${typeof x === 'string' ? `'${x.slice(0, 20)}'` : typeName(x ?? null)}`); r.spend(5); if (!d!.killed) { d!.killed = true; d!.buys = d!.sells = 0; r.emit('dark', { road: w().desks.indexOf(d) }) } return null },
      };
    },
    judge: r => [r.world.over && `${plural(r.world.over, 'desk')} went over the position limit`, r.world.ran && `${plural(r.world.ran, 'desk')} went on running after it had to be stopped`].filter(Boolean).join(', '),
    view: r => {
      const w = r.world, d: Desk = w.cur, pc = (x: number, of: number) => Math.round(Math.min(240, Math.max(0, 100 * x / of))), v = d.killed ? [pc(Math.abs(d.pos), LIMIT), 0, 0, pc(-money(d), MAX_LOSS), 0] : [pc(Math.abs(d.pos), LIMIT), pc(d.pos + d.buys, LIMIT), pc(d.sells - d.pos, LIMIT), pc(-money(d), MAX_LOSS), pc(d.times.length, RATE)], log: [string, boolean][] = w.log.slice(-16);
      return [
        { kind: 'bars', label: `Desk ${d.name}${d.killed ? ', stopped' : ''}: use of each limit in %. All buys: if every open buy is traded`, v, names: ['held', 'all buys', 'all sells', 'loss', 'orders/s'], limit: 100, max: 140, bad: v.flatMap((x, i) => x > 100 ? [i] : []) },
        { kind: 'bars', label: `Pieces held, desk by desk, in % of LIMIT. Bright: stopped. Red: over it, or must be stopped`, v: w.desks.map((x: Desk) => pc(Math.abs(x.pos), LIMIT)), limit: 100, max: 140, bad: w.desks.flatMap((x: Desk, i: number) => x.over || x.ran || x.dead && !x.killed ? [i] : []), mark: w.desks.flatMap((x: Desk, i: number) => x.killed ? [i] : []) },
        { kind: 'cells', label: `Your last answers. Red: wrong or late (${r.lost} and ${r.late} so far). Kept from mad desks: ${w.knocks}`, v: log.map(x => x[0]), bad: log.flatMap((x, i) => x[1] ? [] : [i]) },
      ];
    },
    unit: 'ticks of checking for every 1,000 orders', score: r => Math.round(1000 * (r.vm.now - r.waited) / r.total),
    hints: ['Watch the middle panel in the second after the news. How much did a red desk hold just before? And how many of its orders were already out?', 'You cannot know which open orders will be traded, or when. The news can hit all open buys and none of the sells. So for a new buy, what is the largest number the desk could end with?', 'Keep small running totals for each desk: pieces held, open buys, open sells, cash. Each call changes one or two of them, and no call walks through a list. For the pace, keep the times of the last second in a queue: a new one goes in at the right, old ones fall out at the left. And an id belongs to a desk, not to the house.', "class Desk:\n    def __init__(self):\n        self.held = self.buys = self.sells = self.cash = 0\n        self.price = None\n        self.stopped = False\n        self.ids = set()\n        self.times = deque()\n\ndef on_order(order):\n    d = desks[order.desk]\n    # 1 stopped?  2 pace  3 seen this id?\n    # 4 size  5 price, only the dangerous side\n    if order.side == 'buy':\n        if d.held + ... + order.size > LIMIT:\n            return False\n        d.buys += order.size\n    # the same for a sell, on the other side\n    return True\n\n# on_fill moves size from open to held and changes cash.\n# on_done gives back what was never traded: remember it per order.\n# on_fill and on_price must look at the loss."],
    card: { name: 'Pre-trade risk gate with a kill switch', plain: 'Every order is checked against the worst case before it leaves: what you hold plus everything that is still open on that side. Running totals make the check constant time, and one switch stops everything.', work: 'Exchanges and laws ask for this gate (in the USA the market access rule, SEC 15c3-5). In fast firms it runs in the same process as the strategy, or in an FPGA, in well under a microsecond, and nobody may go around it. In 2012 Knight Capital lost more than 440 million dollars after 45 minutes of trading because old code kept sending orders and nobody could stop it at once. The id is called ClOrdID in the FIX protocol. Left out here: limits on money for the whole house, desks that share goods, messages that cross on the wire, and a kill that arrives too late.', practise: 'LeetCode 933 and 362 for the sliding window. Then write this gate in C++ without any allocation in on_order, and measure it', say: 'You hold 300, the limit is 500, and you have open buys for 150 and open sells for 150. May a buy for 100 leave? Say why the sells do not help.', twist: 'An order is changed from 50 pieces to 80 while a part of it is being traded. Which size counts for the limit until the exchange answers?' },
    found: ['Three programs knock at the gate until morning, very politely, thousands of times. Nothing goes out.', 'In the oldest order book there is an empty line, and next to it: "18 pieces, sent twice, my fault, V. Stahl, age nineteen." Under it he has written the rule about ids.'],
  },
  {
    id: 'they-move-together', place: 'office', storm: .3, words: ['Pairs in order', 'Pairs shut down', 'Pairs still open'],
    title: 'They move together', job: 'Earn from the gap between two prices, and from nothing else', need: [1, .8, .64], sizes: ['4 pairs, 300 minutes', '8 pairs, 480 minutes', '14 pairs, 720 minutes, and some relations break'], par: 19766,
    brief: ['Some goods in the harbour are like two dogs on one lead: oats and barley, copper and brass. One runs ahead, the other catches up. Viggo Stahl does not guess where prices go. When A is far too dear for what B costs, he sells A and buys B, and waits until the gap closes. If he holds the right amounts, it does not matter whether the whole market goes up or down.', 'Each minute you get the open pairs, with the prices pair.a and pair.b. Call hold(pair, a, b) to say how many pieces of each you want to have now. Below 0 means that you sold pieces you only borrowed, so you win when the price falls. Every piece that you buy or sell costs COST ticks. If B moves by 10, A usually moves by some other number, and it is different for each pair.', 'Together the pairs must make GOAL ticks after costs. A pair that falls MAX_DROP ticks below its own best moment is shut down. And nothing lasts for ever: on some long days two goods stop belonging together. The gap does not close then. It finds a new place, or the two get a new relation.'], calls: [
      ['is_open()', 'free', 'True until the last minute is over'],
      ['next_minute()', '1 tick', 'Go to the next minute. Returns a list of the open pairs: .name, .a and .b (prices), .held_a and .held_b (pieces), .money (won or lost so far, after costs)'],
      ['hold(pair, a, b)', '2 ticks', 'Buy or sell until you have a pieces of A (-100 to 100) and b pieces of B (-1000 to 1000). hold(pair, 0, 0) gets out'],
      ['history(pair)', '50 ticks', 'A list of (a, b): the prices of the last 240 minutes, oldest first, without this minute. There is a history before the first minute too'],
      ['COST', 'free', 'Ticks for every piece that you buy or sell'], ['MAX_DROP', 'free', '20,000 ticks'], ['GOAL', 'free', 'What all pairs together must make tonight'],
    ],
    start: `# When the difference is far from its average, bets that it comes back.
typical = {}
while is_open():
    for pair in next_minute():
        gap = pair.a - pair.b
        if pair.name not in typical:
            past = history(pair)
            typical[pair.name] = sum(a - b for a, b in past) / len(past)
        away = gap - typical[pair.name]
        if away > 20:
            hold(pair, -100, 100)
        elif away < -20:
            hold(pair, 100, -100)
        elif abs(away) < 3:
            hold(pair, 0, 0)
`,
    setup(r, w) {
      const P = [4, 8, 14][w], T = [300, 480, 720][w], COST = [1, 3, 5][w], names = shuffle(['oats', 'barley', 'rope', 'sailcloth', 'tar', 'pitch', 'salt', 'herring', 'wool', 'yarn', 'copper', 'brass', 'tea', 'sugar', 'coal', 'coke', 'cork', 'wine', 'lamp oil', 'wicks', 'tin', 'solder', 'flour', 'bread', 'hops', 'malt', 'paper', 'ink'].reduce((a: string[][], x, i) => { if (i % 2) a[a.length - 1].push(x); else a.push([x]); return a }, []), r.rnd) as string[][];
      const ratios = shuffle(Array.from({ length: P }, (_, i) => w ? [.4, 1.8, .6, 1.6, .5, 1.9][i % 6] : 1), r.rnd), ends = shuffle(Array.from({ length: P }, (_, i) => w === 2 ? i < 5 ? 1 : i < 7 ? 2 : 0 : 0), r.rnd), real = new Map<Host, Pair>();
      const pairs: Pair[] = Array.from({ length: P }, (_, i) => {
        const b0 = 900 + r.rnd() * 900; let beta = ratios[i], alpha = 300 + r.rnd() * 500, B = b0, g = 0, shift = 0; const k = .11 + r.rnd() * .03, sd = 19 + r.rnd() * 4, a: number[] = [], b: number[] = [], betas: number[] = [], gap: number[] = [], beta0 = beta, alpha0 = alpha, broke = ends[i] ? Math.floor(T * (.3 + r.rnd() * .35)) : Infinity, way = r.rnd() < .5 ? 1 : -1;
        for (let t = -PAST; t < T; t++) {
          B += bell(r) * 10 + (b0 - B) * .003; if (B < 300) B = 300; if (t === broke && ends[i] === 2) { const n = beta * (r.rnd() < .5 ? .6 : 1.5); alpha += (beta - n) * B; beta = n }
          if (t >= broke && t < broke + 40) shift += way * (5 + r.rnd() * 4); g += -k * g + bell(r) * sd * Math.sqrt(2 * k); const A = alpha + beta * B + g + shift; a.push(Math.max(50, Math.round(A))); b.push(Math.round(B)); betas.push(beta); gap.push(A - alpha0 - beta0 * B);
        }
        const h = new Host('pair', { name: names[i].join('-'), a: a[0], b: b[0], held_a: 0, held_b: 0, money: 0 }), p: Pair = { h, a, b, beta: betas, gap, x: 0, y: 0, money: [0], fromGap: 0, fromMarket: 0, costs: 0, shut: false, broke, best: 0, held: [] }; real.set(h, p); return p;
      });
      r.world = { T, COST, GOAL: [4000, 60000, 100000][w], pairs, real, t: -1, show: 0 }; r.total = P; r.dawn = T * 1e5;
    },
    consts: r => ({ COST: r.world.COST, MAX_DROP: DROP, GOAL: r.world.GOAL }),
    api: r => {
      const w = () => r.world, open = (): Pair[] => w().pairs.filter((p: Pair) => !p.shut), of = (h: Val, f: string): Pair => w().real.get(h) ?? raise('TypeError', `${f}() needs a pair from next_minute(), not ${typeName(h ?? null)}`);
      const cash = (p: Pair) => p.fromGap + p.fromMarket - p.costs, trade = (p: Pair, x: number, y: number) => { const n = Math.abs(x - p.x) + Math.abs(y - p.y); if (!n) return; p.costs += n * w().COST; p.x = x; p.y = y; p.h.at.held_a = x; p.h.at.held_b = y; r.emit('pay', { road: w().pairs.indexOf(p) }) };
      return {
        next_minute: vm => {
          r.spend(1); w().t++; const t = w().t, i = PAST + t; r.waited += 20; vm.sleep(20);
          if (t >= w().T) { for (const p of open()) { trade(p, 0, 0); p.money.push(cash(p)); r.good++; r.emit('send', { road: w().pairs.indexOf(p), late: false }) } return new List([]) }
          for (const p of open()) {
            const da = p.a[i] - p.a[i - 1], db = p.b[i] - p.b[i - 1], m = (p.x * p.beta[i] + p.y) * db; p.fromMarket += m; p.fromGap += p.x * da + p.y * db - m; const c = cash(p); p.money.push(c); p.held.push(p.x); Object.assign(p.h.at, { a: p.a[i], b: p.b[i], money: Math.round(c) });
            p.best = Math.max(p.best, c); if (c < p.best - DROP) { trade(p, 0, 0); p.shut = true; r.lost++; r.blame(`the pair ${p.h.at.name} lost ${Math.round(p.best - c)} from its best moment and was shut down in minute ${t}. ${t > p.broke && t < p.broke + 150 ? 'A and B had stopped moving together' : p.costs > Math.max(-p.fromGap, -p.fromMarket) ? `It paid ${p.costs} for buying and selling` : p.fromMarket < p.fromGap ? 'What you held still moved with the market' : 'The gap went on growing'}`); r.emit('lost', { road: w().pairs.indexOf(p) }) }
          }
          if (t % 40 === 0) { let k = -1, low = Infinity; w().pairs.forEach((p: Pair, j: number) => { const c = cash(p); if (!p.shut && c < low) { low = c; k = j } }); if (k >= 0) w().show = k }
          return new List(open().map(p => p.h));
        },
        history: (_v, [h]) => { const p = of(h, 'history'), i = PAST + Math.max(0, w().t); r.spend(50); return new List(p.a.slice(i - PAST, i).map((a, j) => new Tuple([a, p.b[i - PAST + j]]))) },
        hold: (_v, [h, x, y]) => { const p = of(h, 'hold'), a = int(x, 'the pieces of A', -100, 100), b = int(y, 'the pieces of B', -1000, 1000); r.spend(2); if (p.shut) raise('ValueError', `the pair ${p.h.at.name} was shut down. next_minute() gives only the pairs that are still open`); if (w().t >= 0) trade(p, a, b); return null },
      };
    },
    judge: r => { const s = r.world.pairs.reduce((n: number, p: Pair) => n + p.fromGap + p.fromMarket - p.costs, 0); r.world.sum = s; return s < r.world.GOAL ? `the pairs made ${Math.round(s)} ticks after costs, and the house asked for ${r.world.GOAL}` : '' },
    unit: 'ticks short of 40,000 for each pair', score: r => Math.max(1, Math.round(40000 - r.world.sum / r.world.pairs.length)),
    view: r => {
      const w = r.world, p: Pair = w.pairs[w.show], n = p.held.length, step = Math.ceil(w.T / 75), at = Array.from({ length: Math.ceil(n / step) }, (_, i) => Math.min(n - 1, i * step)), now = w.pairs.map((x: Pair) => Math.round(x.money[x.money.length - 1])), f = (x: number) => (x < 0 ? '-' : '+') + Math.abs(Math.round(x)).toLocaleString('en');
      return [
        { kind: 'line', label: `${p.h.at.name}: how far A is from what B told on day 1. Second line: your pieces of A`, v: at.map(i => Math.round(p.gap[PAST + i])), v2: at.map(i => p.held[i]) },
        { kind: 'line', label: `Its money. From the gap ${f(p.fromGap)}, from the market ${f(p.fromMarket)}, costs ${f(-p.costs)}`, v: at.map(i => Math.round(p.money[i + 1])) },
        { kind: 'bars', label: `Money of each pair, in total ${f(now.reduce((a: number, b: number) => a + b, 0))}. Red: shut down. Bright: the pair above`, v: now, bad: w.pairs.flatMap((x: Pair, i: number) => x.shut ? [i] : []), mark: [w.show] },
      ];
    },
    hints: ['Read the second panel: it says where the money of the weakest pair came from. If a large part comes from the market, you hold too much of one side. If the costs eat the gap, you trade too often.', 'Print pair.a and pair.b for some minutes. When B moves by 10, how far does A move? Then holding 100 of A needs which number of B, so that a move of the whole market adds nothing?', 'A = middle + ratio * B, and what is left over is the gap. The ratio comes from the history: covariance of a and b, divided by the variance of b. Divide the gap by its usual size (its standard deviation) and you have one number that means the same for every pair. A gap of 2 is worth the costs. A gap of 5 is not a better chance: it says that the relation is gone. Get out, wait until it has settled, and learn it again.', "for pair in next_minute():\n    # ma, mb: averages. ratio = cov(a, b) / var(b)\n    # usual: the standard deviation of what is left over\n    gap = (pair.a - ma) - ratio * (pair.b - mb)\n    z = gap / usual\n    if resting[pair.name] > 0:\n        ...                     # after a break: wait, then learn again\n    elif abs(z) > 4:\n        hold(pair, 0, 0)\n        ...\n    elif z > 1.8:\n        hold(pair, -100, round(...))\n    elif z < -1.8:\n        ...\n    elif pair.held_a * z > 0:   # the gap has closed\n        hold(pair, 0, 0)"],
    card: { name: 'Pairs trading: hedge ratio, z-score and structural breaks', plain: 'Two prices with a steady relation leave a gap that comes back to its middle. Hold both sides in the right ratio, so that only the gap is left, and stop when the gap says that the relation is gone.', work: 'This is statistical arbitrage in its smallest form. The word for the relation is cointegration, the ratio is fitted with least squares, and the gap divided by its standard deviation is the z-score. The gap here is made to come back, with a half-life of about 6 minutes, and that is far kinder than real life: most pairs that look good in old data were only luck. Also left out: paying to borrow what you sell, the difference between buying and selling price, orders that fill on one side only, and other firms that hold the same pairs and all leave at once, as in August 2007.', practise: 'With numpy: make a random walk B and A = 2 * B + noise, then a second pair of two separate random walks. Fit both, look at what is left over, and run an ADF test on it (statsmodels has one)', say: 'The daily moves of two prices have a correlation of 0.9. Is that enough for a pair trade?', twist: 'Your fit uses the last 200 minutes, also while you hold the pair. What does a slowly growing gap do to the average and to the standard deviation, and why does your z-score then tell you that all is well? A Kalman filter for the ratio has the same trap.' },
    found: ['Oats and barley close the day exactly where they began. Nobody in the hall understands how anybody earned a coin from that.', '"Two old friends of mine traded wine against cork for half their lives," writes Viggo Stahl. "Then somebody invented the screw cap. The friend who said it cannot go on was poor by spring."'],
  },
  {
    id: 'the-opening-bell', boss: true, place: 'network', storm: .8, words: ['Good minutes', 'Bad minutes', 'Minutes left'],
    title: 'The opening bell', job: 'Open each day at the right price, then buy and sell all day without a false quote', need: [.9, .85, .88], sizes: ['1 short day', '2 days, a shock on each', '4 days, a shock on each, and messages that both lines lose'], par: 2446,
    brief: ['Viggo Stahl gives you his own desk for the last nights. Everything that happens at the exchange reaches you as numbered messages, and they come on two lines, so you hear most of them twice. A line can lose a message. Sometimes both lose the same one, and then every price in your book after that may be false. snapshot() gives you the whole book again, a little old.', 'Before the bell, orders to buy and to sell pile up and nobody trades. At the message \'bell\' you say the opening price with open_at(). Of all prices that stand in the book, it is the one where the most pieces change hands: orders to buy at that price or higher against orders to sell at that price or lower. If two prices are equal, take the one with fewer pieces left over, then the lower one. A wrong opening price loses the night.', 'From \'start\' to \'close\' you hold a price to buy and a price to sell. Once a minute the exchange looks: both sides must stand, with LEAST pieces or more, at most WIDE ticks apart, and they must not cross the true book. No quote may leave that could take you over CAP pieces, held or owed. Customers take the better price, and for hours there may be more buyers than sellers. Once a day there is bad news from the sea, and the price jumps. A quote that crosses the true book for 500 ticks is taken by somebody faster. In the end the house wants GOAL ticks of money.'], calls: [
      ['is_open()', 'free', 'True until the last minute was looked at'],
      ['next_message()', '1 tick', 'Wait for the next message from either line: .seq (1, 2, 3 ...), .kind, .id, .side (\'buy\' or \'sell\'), .price, .size. The kinds: \'add\' (a new order), \'cut\' (.size pieces of order .id are gone), \'gone\' (all of order .id), \'bell\', \'start\', \'close\' (the day ends and the book is empty). After the very last message it gives None'],
      ['snapshot()', '300 ticks', 'The whole book as it was about 600 ticks ago: .seq is the last message in it, .orders a list of (id, side, price, size). It never jumps over a bell, start or close that you have not received'],
      ['open_at(price)', '5 ticks', 'Say the opening price, between \'bell\' and \'start\''],
      ['position()', '1 tick', 'How many pieces you held when the last message came. Below 0: you owe them'],
      ['quote(bid, bid_size, ask, ask_size)', '5 ticks', 'Replace both of your prices. None takes a side back. What was traded since the last message is taken off the new size. The same price with the same size or less keeps its place in the line'],
      ['CAP', 'free', '100 pieces, held or owed'], ['WIDE', 'free', '8 ticks between your two prices'], ['LEAST', 'free', '5 pieces on each side'], ['GOAL', 'free', 'The money you need after the last day'],
    ],
    start: `# Keeps the orders by id, and quotes 2 ticks around the middle.
book = {}
last = 0
trading = False

def best(side):
    prices = [o[1] for o in book.values() if o[0] == side]
    return max(prices) if side == 'buy' else min(prices)

while is_open():
    m = next_message()
    if m.seq <= last:
        continue            # the other line was faster
    last = m.seq
    if m.kind == 'add':
        book[m.id] = [m.side, m.price, m.size]
    elif m.kind == 'cut' and m.id in book:
        book[m.id][2] -= m.size
    elif m.kind == 'gone':
        book.pop(m.id, None)
    elif m.kind == 'bell':
        open_at((best('buy') + best('sell')) // 2)
    elif m.kind == 'start':
        trading = True
    elif m.kind == 'close':
        trading = False
        book = {}
    if trading and book:
        middle = (best('buy') + best('sell')) // 2
        quote(middle - 2, 20, middle + 2, 20)
`,
    setup(r, w) {
      const D = [1, 2, 4][w], N = [350, 900, 1300][w], tape: Tape[] = [], feed: { at: number; h: Host }[] = [], all: { at: number; h: Host; seq: number; hold: boolean }[] = [], snaps: { at: number; seq: number; book: Rest[] }[] = []; let t = 200, seq = 0, id = 0, minutes = 0, V = 1500 + Math.floor(r.rnd() * 1000);
      const days: { price: number; from: number }[] = [], quiet = new Set<number>();
      for (let d = 0; d < D; d++) {
        const book = new Map<number, Rest>(), top = (): [number, number, number, number] => { let b = 0, a = 1e9, sb = 0, sa = 0; for (const o of book.values()) if (o.buy) { if (o.price > b) { b = o.price; sb = o.at } } else if (o.price < a) { a = o.price; sa = o.at } return [b, a, sb, sa] };
        const say = (kind: string, x: Record<string, Val> = {}, hold = false) => { seq++; all.push({ at: t, seq, hold, h: new Host('message', { seq, kind, id: null, side: null, price: null, size: null, ...x }) }); snaps.push({ at: t, seq, book: [...book.values()].map(o => ({ ...o })) }) };
        const add = (buy: boolean, price: number, size: number) => { const o = { id: ++id * 7 % 1000003, buy, price, size, at: t }; book.set(o.id, o); say('add', { id: o.id, side: buy ? 'buy' : 'sell', price, size }) };
        const gone = (o: Rest) => { book.delete(o.id); say('gone', { id: o.id }) }, cut = (o: Rest, n: number) => { if (n >= o.size) return gone(o); o.size -= n; say('cut', { id: o.id, size: n }) };
        for (let i = 0, n = [30, 50, 70][w]; i < n; i++) { t += 40 + Math.floor(r.rnd() * 120); const buy = r.rnd() < .5, u = r.rnd(); if (book.size > 12 && u < .12) gone(pick(r, [...book.values()])); else if (book.size > 12 && u < .24) { const o = pick(r, [...book.values()]); cut(o, 1 + Math.floor(o.size * .4)) } else add(buy, V + (buy ? 1 : -1) * (Math.floor(r.rnd() * 18) - 8), 3 + Math.floor(r.rnd() * 20)) }
        t += 100; const [open, volume] = uncross(book.values()); say('bell', {}, true); tape.push({ at: t, k: 3, day: d, price: open }); t += [5000, 8000, 12000][w]; V = open;
        for (const buy of [true, false]) { let left = volume; for (const o of [...book.values()].filter(o => o.buy === buy).sort((x, y) => (buy ? y.price - x.price : x.price - y.price) || x.at - y.at)) { if (!left) break; const n = Math.min(left, o.size); left -= n; t += 10; cut(o, n) } }
        for (const o of [...book.values()]) if (o.buy ? o.price > V - 4 : o.price < V + 4) { t += 20; gone(o) }
        for (let i = 0; i < 14; i++) { t += 20; add(i % 2 === 0, V + (i % 2 ? 1 : -1) * (4 + Math.floor(i / 3)), 4 + Math.floor(r.rnd() * 15)) }
        t += 200; say('start', {}, true); tape.push({ at: t, k: 4, day: d, best: top(), fair: V }); const from = t, boom = w ? Math.floor(N * (.3 + r.rnd() * .4)) : -1; let storm = 0, lean = .5;
        for (let i = 0; i < N; i++) {
          if (i === boom) { const by = (r.rnd() < .5 ? -1 : 1) * (18 + Math.floor(r.rnd() * 10)); V += by; storm = 60; for (let k = 0; k < 3; k++) tape.push({ at: t + k * 120, k: 1, buy: by > 0, size: 25, reach: 1e6, fair: V, day: d }); if (w === 2) for (let k = 3; k < 9; k++) quiet.add(seq + k) }
          else if (!storm && r.rnd() < .07) { const by = r.rnd() < .5 ? -1 : 1; V += by; if (r.rnd() < .5) tape.push({ at: t + 1, k: 1, buy: by > 0, size: 5 + Math.floor(r.rnd() * 10), reach: 2, fair: V, day: d }) }
          if (w === 2 && !storm && r.rnd() < .003) for (let k = 0, n = 1 + Math.floor(r.rnd() * 4); k < n; k++) quiet.add(seq + 1 + k);
          t += Math.floor((storm ? 25 : 60) + r.rnd() * (storm ? 60 : 240)); if (storm) storm--; if (i % 150 === 0) lean = w ? pick(r, [.35, .5, .65]) : .5;
          const os = [...book.values()], bids = os.filter(o => o.buy), asks = os.filter(o => !o.buy), oldB = bids.filter(o => o.price > V - 3).sort((x, y) => y.price - x.price)[0], oldA = asks.filter(o => o.price < V + 3).sort((x, y) => x.price - y.price)[0], u = r.rnd();
          if (oldB || oldA) { const o = (oldB ?? oldA)!; if (r.rnd() < .3 || (o.buy ? bids : asks).length < 4) add(o.buy, V + (o.buy ? -1 : 1) * (4 + Math.floor(r.rnd() * 6)), 3 + Math.floor(r.rnd() * 18)); else gone(o) } else if (bids.length < 8 || asks.length < 8 || u < .4 && os.length < 44) { const buy = bids.length < 8 && bids.length <= asks.length ? true : asks.length < 8 ? false : r.rnd() < .5; add(buy, V + (buy ? -1 : 1) * (4 + Math.floor(-Math.log(1 - r.rnd()) * 2.5)), 3 + Math.floor(r.rnd() * 18)) } else if (u < .7) { const o = pick(r, os); cut(o, 1 + Math.floor(o.size * r.rnd() * .6)) } else gone(pick(r, os));
          tape.push({ at: t, k: 0, best: top(), fair: V, day: d }); if (r.rnd() < .4) tape.push({ at: t + Math.floor(r.rnd() * 50), k: 1, buy: r.rnd() < lean, size: 4 + Math.floor(r.rnd() * 10), reach: 2 + Math.floor(r.rnd() * 4), day: d });
        }
        t += 100; book.clear(); say('close', {}, true); tape.push({ at: t, k: 5, day: d, fair: V }); days.push({ price: open, from }); for (let m = from + 2 * MINUTE; m < t; m += MINUTE) { tape.push({ at: m, k: 2, day: d }); minutes++ } t += 3000;
      }
      tape.sort((a, b) => a.at - b.at); const loss = [0, .02, .04][w], bells = all.filter(m => m.hold).map(m => m.seq); for (const m of all) if (bells.some(b => m.seq > b - 15 && m.seq < b + 25)) m.hold = true; for (const m of all) { const both = !m.hold && quiet.has(m.seq), a = !m.hold && r.rnd() < loss, b = !m.hold && !a && r.rnd() < loss; if (!both && !a) feed.push({ at: m.at + 10, h: m.h }); if (!both && !b) feed.push({ at: m.at + 30 + Math.floor(r.rnd() * 60), h: m.h }) } const holes = all.filter(m => !m.hold && quiet.has(m.seq)); feed.sort((a, b) => a.at - b.at);
      r.world = { D, tape, i: 0, holes, feed, f: 0, snaps, bells, heard: 0, days, q: null as Quote | null, held: 0, known: 0, offA: 0, offB: 0, cash: 0, best: null, fair: V, trading: false, day: 0, said: Array(D).fill(null), eaten: '', wrong: [] as number[], risk: 0, cross: 0, picked: 0, GOAL: [300, 800, 8000][w], mins: [] as { d: number; s: number; held: number }[], pts: [] as number[][], every: Math.ceil(N / 72), ticks: 0, sn: 0, n: 0 }; r.total = minutes; r.dawn = t + 100000;
    },
    consts: r => ({ CAP, WIDE, LEAST, GOAL: r.world.GOAL }),
    api: r => {
      const w = () => r.world;
      /** Messages that have arrived and were not taken yet. */
      const behind = () => { let i = w().f; while (i < w().feed.length && w().feed[i].at <= r.vm.now) i++; return i - w().f };
      const deal = (buy: boolean, n: number, why: string) => { const q: Quote = w().q, p = buy ? q.ask! : q.bid!; if (buy) { n = Math.min(n, q.asks); q.asks -= n; w().held -= n; w().cash += n * p; w().offA += n; if (!q.asks) { q.ask = null; w().eaten = 'ask' } } else { n = Math.min(n, q.bids); q.bids -= n; w().held += n; w().cash -= n * p; w().offB += n; if (!q.bids) { q.bid = null; w().eaten = 'bid' } } if (n) { r.emit('pay', { road: w().day }); if (why) { w().picked += n; r.blame(why) } } };
      /** Somebody faster takes a quote that crosses the true book. */
      const snipe = (now: number) => { const q: Quote | null = w().q, b = w().best; if (!q || !b || !w().trading) { w().cross = 0; return } const hitB = q.bid !== null && q.bid >= b[1], hitA = q.ask !== null && q.ask <= b[0]; if (!hitB && !hitA) { w().cross = 0; return } if (!w().cross) w().cross = now; else if (now - w().cross >= FAST) { deal(!hitB, 1e9, `you still ${hitB ? `bid ${q.bid} when others already sold at ${b[1]}` : `sold at ${q.ask} when others already bid ${b[0]}`}. Somebody faster took it all`); w().cross = 0 } };
      const go = (now: number) => {
        while (w().i < w().tape.length && w().tape[w().i].at <= now) {
          const e: Tape = w().tape[w().i++]; snipe(e.at); const q: Quote | null = w().q; w().day = e.day; if (e.fair !== undefined) w().fair = e.fair; if (e.best) w().best = e.best;
          if (e.k === 1) { if (!q || !w().trading) continue; const b = w().best; if (e.buy ? q.ask !== null && q.ask <= w().fair + e.reach! && (q.ask < b[1] || q.ask === b[1] && q.sinceA < b[3]) : q.bid !== null && q.bid >= w().fair - e.reach! && (q.bid > b[0] || q.bid === b[0] && q.sinceB < b[2])) deal(e.buy!, e.size!, '') }
          else if (e.k === 2) {
            const b = w().best, two = q && q.bid !== null && q.ask !== null && q.bids >= LEAST && q.asks >= LEAST, crossed = q && (q.bid !== null && q.bid >= b[1] || q.ask !== null && q.ask <= b[0]), s = crossed ? 2 : !two || q!.ask! - q!.bid! > WIDE ? 1 : 0; w().mins.push({ d: e.day, s, held: w().held });
            if (!s) { r.good++; r.emit('send', { road: e.day, late: false }) } else if (s === 1) { r.late++; const p = w().mins[w().mins.length - 2]; const hole = w().holes.filter((h: any) => h.at < e.at && h.at > e.at - 40 * MINUTE).pop(); if (p && p.s && p.d === e.day) r.blame((!q || q.bid === null && q.ask === null ? 'two minutes in a row were checked, and you had no quotes in the market' + (w().eaten ? '. Customers had taken them, and you did not quote again' : '') : !two ? `two minutes in a row were checked, and one side of your quote was missing or under ${LEAST} pieces. You held ${w().held} pieces` + (w().eaten ? `. Customers had taken your whole ${w().eaten}, and you did not quote again` : '') : `two minutes in a row were checked, and your quotes were ${q!.ask! - q!.bid!} ticks apart`) + (hole ? `. Some time before, message ${hole.seq} was lost on both lines` : '')); r.emit('send', { road: e.day, late: true }) } else { r.lost++; r.blame(`your quote ${q!.bid} to ${q!.ask} was a mistake: the true book stood at ${b[0]} to ${b[1]}`); r.emit('lost', { road: e.day }) }
          } else if (e.k === 4) { w().trading = true; if (w().said[e.day] !== w().days[e.day].price) { w().wrong.push(e.day); r.blame(w().said[e.day] === null ? `day ${e.day + 1} opened, and nobody had said a price. ${behind() > 9 ? `${behind()} messages were waiting for you: your program is too slow` : 'The bell was the moment for it'}` : `you opened day ${e.day + 1} at ${w().said[e.day]}, but the most pieces change hands at ${w().days[e.day].price}`); r.emit('strike') } else r.emit('light', { road: e.day }) }
          else if (e.k === 5) { w().trading = false; w().cash += w().held * w().fair - Math.abs(w().held) * 3; w().held = 0; w().q = null }
          if (e.k === 0 && w().ticks++ % w().every === 0) { const b = w().best, o = w().days[e.day].price, y = (b[0] + b[1]) / 2 - o, was = w().pts[w().pts.length - 1]; w().pts.push([e.day, y, q && q.bid !== null && q.ask !== null ? (q.bid + q.ask) / 2 - o : was && was[0] === e.day ? was[2] : y]) }
        }
        snipe(now); while (w().sn + 1 < w().snaps.length && w().snaps[w().sn + 1].at <= now) w().sn++;
      };
      const know = () => { w().known = w().held; w().offA = w().offB = 0 };
      const side = (p: Val, n: Val, what: string): [number | null, number] => { if (p === null) return [null, 0]; const a = int(p, `the ${what}`, 1, 1e6), b = int(n ?? 0, `the ${what} size`, 0, 1000); return b ? [a, b] : [null, 0] };
      return {
        next_message: vm => { r.spend(1); const x = w().feed[w().f]; if (!x) { go(Infinity); return null } if (x.at > vm.now) { r.waited += x.at - vm.now; vm.sleep(x.at - vm.now) } w().f++; w().n++; if (x.h.at.seq === w().bells[w().heard]) w().heard++; go(vm.now); know(); return x.h },
        snapshot: vm => { r.spend(300); go(vm.now); know(); let i = 0, lo = 0, hi = w().snaps.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (w().snaps[m].at <= vm.now - 600 && !(w().snaps[m].seq >= w().bells[w().heard])) { i = m; lo = m + 1 } else hi = m - 1 } const s = w().snaps[i]; return new Host('snapshot', { seq: s.seq, orders: new List(s.book.map((o: Rest) => new Tuple([o.id, o.buy ? 'buy' : 'sell', o.price, o.size]))) }) },
        open_at: (vm, [p]) => { const x = int(p, 'the opening price', 1, 1e6); r.spend(5); go(vm.now); const d = w().days.findIndex((_: any, i: number) => w().said[i] === null && w().days[i].from > vm.now); if (d >= 0) w().said[d] = x; else if (w().trading) r.blame(`the price ${x} for day ${w().day + 1} came ${vm.now - w().days[w().day].from} ticks after trading had started. Your program is behind the messages`); return null },
        position: () => { r.spend(1); return w().known },
        quote: (vm, [b, n, a, m]) => {
          const [bid, bids] = side(b, n, 'bid'), [ask, asks] = side(a, m, 'ask'); if (bid !== null && ask !== null && bid >= ask) raise('ValueError', `your bid ${bid} is not below your ask ${ask}. You would trade with yourself`); r.spend(5); go(vm.now); if (!w().trading) { w().q = null; return false }
          if (w().known + bids > CAP || w().known - asks < -CAP) { w().risk++; r.blame(`a quote left that could take you from ${w().known} to ${w().known + bids > CAP ? w().known + bids : w().known - asks} pieces. The limit is ${CAP}`) }
          w().eaten = ''; const q: Quote | null = w().q, nb = Math.max(0, bids - w().offB), na = Math.max(0, asks - w().offA); w().q = { bid: nb ? bid : null, bids: nb, ask: na ? ask : null, asks: na, sinceB: q && q.bid === bid && nb <= q.bids ? q.sinceB : vm.now, sinceA: q && q.ask === ask && na <= q.asks ? q.sinceA : vm.now }; return true;
        },
      };
    },
    judge: r => { const w = r.world, m = Math.round(w.cash + w.held * w.fair); w.money = m; return w.wrong.length ? `${plural(w.wrong.length, 'day')} opened at a wrong price` : w.risk ? `${plural(w.risk, 'quote')} could have broken the limit of ${CAP} pieces` : m < w.GOAL ? `you ended with ${m} ticks of money, and the house asked for ${w.GOAL}` : '' },
    unit: 'ticks of work for every 100 messages', score: r => Math.round(100 * (r.vm.now - r.waited) / Math.max(1, r.world.n)),
    view: r => {
      const w = r.world, d = w.day, q: Quote | null = w.q, pts: number[][] = w.pts.filter((x: number[]) => x[0] === d), mins: { d: number; s: number; held: number }[] = w.mins.slice(-40), book: Rest[] = w.snaps[w.sn].book, buys = book.filter(o => o.buy), mid = w.trading && w.best ? Math.round((w.best[0] + w.best[1]) / 2) : buys.length ? Math.max(...buys.map(o => o.price)) - 8 : w.fair, low = mid - 12, row = Array.from({ length: 25 }, (_, i) => book.reduce((n, o) => n + (o.price === low + i ? o.size : 0), 0) ), mine = [q?.bid, q?.ask].flatMap(p => p && p >= low && p < low + 25 ? [p - low] : []); if (q) for (const [p, n] of [[q.bid, q.bids], [q.ask, q.asks]]) if (p && p >= low && p < low + 25) row[p - low] += n!;
      let late = 0; while (w.f + late < w.feed.length && w.feed[w.f + late].at <= r.vm.now) late++;
      const crossed = q && w.trading && w.best && (q.bid !== null && q.bid >= w.best[1] || q.ask !== null && q.ask <= w.best[0]), money = Math.round(w.cash + w.held * w.fair);
      return [
        { kind: 'bars', label: `Day ${d + 1}: pieces in the true book at each price, ${low} to ${low + 24}. ${crossed ? 'Red: your quote crosses it' : w.trading ? 'Bright: yours' : 'No trading now'}`, v: row, mark: crossed ? [] : mine, bad: crossed ? mine : [] },
        { kind: 'line', label: `True middle and yours, from the open.${w.trading ? ` You said ${w.said[d] ?? 'nothing'}, right was ${w.days[d].price}.` : ''}${late > 5 ? ` ${late} messages behind` : ''}`, v: pts.map(x => x[1]), v2: pts.map(x => x[2]) },
        { kind: 'bars', label: `Pieces you held, each minute. Red: false quote. Bright: a side missing. Money ${money} of ${w.GOAL}`, v: mins.map(x => x.held), bad: mins.flatMap((x, i) => x.s === 2 ? [i] : []), mark: mins.flatMap((x, i) => x.s === 1 ? [i] : []) },
      ];
    },
    hints: ['Look at the two lines in the middle panel. As long as they run together, your book is true. Find the moment when they part. What was the .seq of the message just before, and what was the next one?', 'There are four small jobs here, and you have done each of them on its own: keep a true book from a feed with holes, find one price from many orders, quote around the middle and lean against what you hold, and check the limit before anything leaves. Which one fails first?', 'A message with a number that is too high is not late, it is early: keep it. The other line may still bring the missing one. If it does not, take your quotes back, ask for a snapshot, and then apply every kept message with a higher number than snapshot.seq. For the quotes: if you hold many pieces, move both prices down, so that the next customer buys from you. And never offer to buy more than CAP - held.', "later = {}\nwhile is_open():\n    m = next_message()\n    if m is None:\n        break\n    if m.seq > last:\n        later[m.seq] = m\n    if last + 1 not in later and len(later) > 3:\n        ...              # quotes back, snapshot, drop what is in it\n    while last + 1 in later:\n        last += 1\n        apply(later.pop(last))   # add, cut, gone, bell, start, close\n    if not trading or later:\n        continue\n    held = position()\n    middle = ...\n    centre = round(middle - held / 25)\n    quote(centre - 2, min(20, ...), centre + 2, min(20, ...))"],
    card: { name: 'Tick to trade: feed, book, auction, quotes and risk in one loop', plain: 'One message comes in, the book changes, a price comes out, and a check stands before the door. Each part is simple. The craft is that no part may trust a false book.', work: 'This is the main loop of a market maker. Real feeds do come on two lines, A and B, with sequence numbers, and firms join them in this way. Opening auctions use this rule with more tie-breaks, and many exchanges give market makers duties such as a widest spread and a smallest size. The time from a message to your order is called tick-to-trade: well under a microsecond in hardware, a few microseconds in good C++. Left out here: fees, hidden orders, your own orders in the auction, trading halts, and rivals who read the same feed. Here the customers are friendlier than in life: most of them know nothing.', practise: 'LeetCode 1801 for the book. Then the whole loop in C++: read messages from a file, keep the book in arrays by price, and measure the slowest 1% of all steps, not the average', say: 'Message 5,017 is missing on both lines and you have live quotes. What do you do first, second and third, and why in that order?', twist: 'After a shock the middle of the book is nearly meaningless for a moment. How would you notice that from the messages alone, and is it better to quote wider, smaller, or not at all when the exchange is counting your minutes?' },
    found: ['The last bell. The hall empties slowly, and for the first time in years somebody turns the lamps down instead of off.', 'Viggo Stahl closes the order book and puts it into your hands. "Polite, fast, never late," he says. "And one more, which I learned last: know when your book is false."', 'Far out on the water the light begins to blink. He counts with one finger on the window. The fourteenth word is AND.'],
  },
];
