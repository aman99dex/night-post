import { List, Tuple, raise, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { int, Flt, Host } from '../kit.ts';

/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const some = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));

// ---- the exchange itself: one book, matched by price and then by time. The first two nights are checked against it. ----
const BUY = 0, SELL = 1, SIDES = ['buy', 'sell'];
type Ord = { id: number; side: number; price: number; lots: number };
type Fill = { id: number; price: number; lots: number };
/** A Set keeps the order of arrival and forgets one item in constant time, so it is the queue at one price. */
class Book {
  q: Map<number, Set<Ord>>[] = [new Map(), new Map()]; sum: Map<number, number>[] = [new Map(), new Map()]; all = new Map<number, Ord>(); top: (number | null)[] = [null, null];
  meets(side: number, price: number) { const p = this.top[1 - side]; return p !== null && (side === BUY ? p <= price : p >= price) }
  add(o: Ord) { const q = this.q[o.side]; if (!q.has(o.price)) { q.set(o.price, new Set()); this.sum[o.side].set(o.price, 0); const t = this.top[o.side]; if (t === null || (o.side === BUY ? o.price > t : o.price < t)) this.top[o.side] = o.price } q.get(o.price)!.add(o); this.all.set(o.id, o); this.sum[o.side].set(o.price, this.sum[o.side].get(o.price)! + o.lots) }
  take(o: Ord, lots: number) { const s = this.sum[o.side], q = this.q[o.side]; s.set(o.price, s.get(o.price)! - lots); if ((o.lots -= lots) > 0) return; this.all.delete(o.id); const l = q.get(o.price)!; l.delete(o); if (!l.size) { q.delete(o.price); s.delete(o.price); if (this.top[o.side] === o.price) this.top[o.side] = q.size ? Math[o.side === BUY ? 'max' : 'min'](...q.keys()) : null } }
  place(o: Ord): Fill[] { const out: Fill[] = []; while (o.lots > 0 && this.meets(o.side, o.price)) { const p = this.top[1 - o.side]!, w = this.q[1 - o.side].get(p)!.values().next().value!, n = Math.min(o.lots, w.lots); out.push({ id: w.id, price: p, lots: n }); o.lots -= n; this.take(w, n) } if (o.lots > 0) this.add(o); return out }
  best(side: number): [number, number] | null { const p = this.top[side]; return p === null ? null : [p, this.sum[side].get(p)!] }
}
/** What happened at the exchange: an order comes in, or somebody takes one back. */
type Deed = { id: number; side: number; price: number; lots: number; cancel: boolean };
/** Makes a stream of deeds around a price that drifts. live: how many orders should wait. calls: share of cancels. */
const crowd = (r: Run, n: number, live: number, o: { hit: number; big: number; sweep: number; back: number }): Deed[] => {
  const b = new Book(), ids: number[] = [], gone: number[] = [], out: Deed[] = []; let id = 100 + some(r, 0, 800);
  const passive = (): Deed => { const side = some(r, 0, 1), s = side === BUY ? -1 : 1, mine = b.top[side], other = b.top[1 - side], base = mine ?? (other !== null ? other + s : 1000 + s), u = r.rnd(); let d = u < .3 ? 0 : u < .65 ? 1 : u < .9 ? 2 : 3 + some(r, 0, 2); if (other !== null && Math.abs(base - other) > 1 && r.rnd() < .5) d = -1; return { id: id += some(r, 1, 2), side, price: base + s * d, lots: some(r, 1, 9), cancel: false } };
  while (out.length < n) {
    const u = r.rnd(), full = b.all.size / (live * Math.min(1, .15 + out.length / (n * .25))); let d: Deed;
    if (u < o.hit && b.q[BUY].size > 2 && b.q[SELL].size > 2) { const side = some(r, 0, 1), p = b.top[1 - side]!, deep = r.rnd() < o.sweep; d = { id: id += some(r, 1, 2), side, price: p + (side === BUY ? 1 : -1) * (deep ? some(r, 0, 1) : 0), lots: deep ? Math.ceil(Math.min(o.big * 12, b.sum[1 - side].get(p)!) * (.9 + r.rnd() * .5)) : some(r, 1, o.big), cancel: false } }
    else if (gone.length && u < o.hit + o.back) d = { id: gone[some(r, Math.max(0, gone.length - 9), gone.length - 1)], side: 0, price: 0, lots: 0, cancel: true };
    else if (r.rnd() < Math.min(.9, .5 * full ** 3) && b.q[BUY].size > 2 && b.q[SELL].size > 2) { let x = 0; do { const i = r.rnd() < .85 ? Math.floor(ids.length * (.9 + .1 * r.rnd())) : some(r, 0, ids.length - 1); x = ids[i]; ids.splice(i, 1) } while (!b.all.has(x)); d = { id: x, side: 0, price: 0, lots: 0, cancel: true } }
    else d = passive();
    out.push(d); if (d.cancel) { const w = b.all.get(d.id); if (w) b.take(w, w.lots) } else { for (const f of b.place({ ...d })) if (!b.all.has(f.id)) gone.push(f.id); if (b.all.has(d.id)) ids.push(d.id) }
  }
  return out;
};

// ---- first in line ----
type Msg = { d: Deed; at: number; ask: number; h: Host };
/** What the board shows about the last queue that was touched. */
type Look = { label: string; v: (number | null)[]; mark: number[]; bad: number[] };
const PATIENCE = 25000;
/** The part of a queue around one order. */
const around = (b: Book, side: number, price: number, id: number, bad = -1): { v: number[]; at: number; bad: number; size: number; from: number } => { const l = [...(b.q[side].get(price) ?? [])].map(o => o.id), i = l.indexOf(id), k = bad < 0 ? i : l.indexOf(bad), from = i < 16 ? 0 : i - 9; return { v: l.slice(from, from + 18), at: i - from, bad: k - from, size: l.length, from } };

// ---- from the tape ----
/** One packet of the tape. at: when it left the exchange. top: the best prices and lots just after it. */
type Tape = { seq: number; at: number; f: Record<string, Val>; top: (number | null)[] };
/** One packet on its way over a line. */
type Post = { at: number; line: string; t: Tape | null; h: Host };
const FRESH = 3000, BLIND = 700, SNAP = 3500, ALLOWED = 20;

// ---- both sides ----
const GOODS = 'lamp oil,salt,tar,rope,copper wire,herring,sailcloth,candle wax,barley,coal,window glass,cork,flax,tin,amber,soap'.split(','), LAG = 4, MOST = 10, GOAL = 30;
/** What it costs to get rid of the lots that are left: 6 for the first, 12 for the second, and so on. */
const clear = (n: number) => 3 * Math.abs(n) * (Math.abs(n) + 1);
/** One finished trade: how many coins it was worth against the true price some beats later. */
type Deal = { t: number; price: number; buy: boolean; after: number | null };

// ---- place in line ----
const TICK = 10, TAKER = 3, MAKER = 2;
/** One small market around one errand, always told as if you want to buy. For somebody who sells, prices are turned round at the counter. Each lot in a queue is one entry: true is yours. */
class Street {
  ask: number; near = new Map<number, boolean[]>(); far: number; push = 0; left = 0; done = 0; paid = 0; fills: { p: number; n: number; maker: boolean }[] = []; ate = 0; sold = 0; rnd: () => number; k: number; wild: boolean; moves = 0;
  constructor(rnd: () => number, k: number, wild = true) { this.rnd = rnd; this.k = k; this.wild = wild; this.ask = 1; this.near.set(0, this.crowd(25, 70)); this.far = 25 + Math.floor(rnd() * 45); this.turn() }
  get bid() { return this.ask - 1 }
  crowd(lo: number, hi: number) { return Array(lo + Math.floor(this.rnd() * (hi - lo + 1))).fill(false) as boolean[] }
  turn() { const u = this.wild ? this.rnd() : 0; this.push = u < .34 ? 0 : u < .5 + .34 / 2 ? 1 : -1; this.left = 16 + Math.floor(this.rnd() * 40) }
  many(mean: number) { let n = 0, x = mean * 2 * this.rnd(); while (x > 1 || this.rnd() < x) { n++; x-- } return n }
  q(p: number) { let l = this.near.get(p); if (!l) this.near.set(p, l = []); return l }
  /** Half a beat of other people: they trade, they leave, they come. */
  half() {
    if (this.left-- <= 0) this.turn(); const u = this.push, q = this.q(this.bid);
    const sells = this.many(1 * (u < 0 ? 2 : u > 0 ? .5 : 1)), buys = this.many(1 * (u > 0 ? 2 : u < 0 ? .5 : 1)); this.ate += sells; this.sold += buys;
    for (let i = 0; i < sells && q.length; i++) if (q.shift()) this.fill(this.bid, 1, true); this.far -= buys;
    for (const [p, l] of this.near) for (let i = l.length - 1; i >= 0; i--) if (!l[i] && this.rnd() < (p < this.bid ? .01 : u < 0 ? .07 : .015)) l.splice(i, 1);
    this.far -= this.many(Math.max(0, this.far) * (u > 0 ? .07 : .015));
    for (let i = this.many(u > 0 ? 2.4 : u < 0 ? .3 : 1.5); i > 0; i--) this.q(this.bid).push(false); this.far += this.many(u < 0 ? 2.4 : u > 0 ? .3 : 1.5);
    if (this.far <= 0) this.move(1); else if (!q.length) this.move(-1);
  }
  move(d: number) {
    this.moves++; this.ask += d;
    // A new price begins with a short queue on the side that moved in, and an older, longer one on the other side.
    if (d > 0) { this.far = 20 + Math.floor(this.rnd() * 45); const q = this.q(this.bid); for (let i = 4 + Math.floor(this.rnd() * 8); i > 0; i--) q.push(false) }
    else { this.far = 4 + Math.floor(this.rnd() * 8); const q = this.q(this.bid), n = 20 + Math.floor(this.rnd() * 45); while (q.length < n) q.push(false) }
  }
  fill(p: number, n: number, maker: boolean) { n = Math.min(n, this.k - this.done); if (n <= 0) return 0; this.done += n; this.paid += n * (p * TICK + (maker ? -MAKER : TAKER)); this.fills.push({ p, n, maker }); return n }
  /** Your lots that wait: at which price, and how many are in front of the first of them. */
  mine(): { p: number; n: number; ahead: number }[] { return [...this.near].map(([p, l]) => ({ p, n: l.filter(x => x).length, ahead: l.indexOf(true) })).filter(x => x.n) }
  /** An order arrives. now: take what is there, up to this price. wait: only stand in line. limit: both. */
  send(p: number, n: number, kind: string) {
    let got = 0; if (p >= this.ask) { if (kind === 'wait') return -1; while (n > 0 && p >= this.ask) { const k = Math.min(n, this.far); got += this.fill(this.ask, k, false); n -= k; this.far -= k; if (this.far <= 0) this.move(1) } }
    if (kind !== 'now' && n > 0) { const q = this.q(p); for (let i = 0; i < n; i++) q.push(true); if (p === this.bid) return got } return got;
  }
  pull() { for (const [p, l] of this.near) this.near.set(p, l.filter(x => !x)) }
}

export const bookA: Night[] = [
  {
    id: 'first-in-line', title: 'First in line', place: 'office', storm: .2, words: ['Right and in time', 'Late or wrong', 'Still to come'],
    job: 'Match buyers and sellers in a fair order', need: [1, .98, .98], sizes: ['40 messages', '1,000 messages', '10,000 messages, long queues'], par: 169200,
    brief: [`On the quay of Lowmere stands the exchange. Two prices for everything hang on the wall, and the machine under them still hums. "Viggo Stahl," says a man in a grey coat, and shakes your hand before you have stretched it out. "You are four seconds early. Good. Please keep the book."`,
      `The book holds every order that waits. When a new order comes in, it trades with the waiting orders of the other side, as long as the prices meet: a buyer never pays more than order.price, a seller never takes less. The best price goes first, for the buyer the lowest and for the seller the highest. At the same price, the order that came first goes first. The trade is made at the price of the one who waited. Lots that find nobody wait in the book, at the end of the line. An order that has traded only a part keeps its place.`,
      `People also take orders back, all the time. Sometimes that message comes when the order has already traded to the end, and then there is nothing to do. For the wall outside, best(side) is asked now and then. Every message must be done within 25,000 ticks. With a single trade for the wrong person, the night does not count.`],
    calls: [
      ['place(order)', 'you write this', 'A new order: .id, .side (\'buy\' or \'sell\'), .price in whole ticks and .lots. Call trade() for every trade it makes, in the right order'],
      ['cancel(id)', 'you write this', 'The owner takes back what is left of the order with this id'],
      ['best(side)', 'you write this', 'Return the best waiting price of \'buy\' or \'sell\' and all lots that wait there, as (price, lots). None if nobody waits'],
      ['trade(id, price, lots)', '2 ticks', 'The new order trades with the waiting order that has this id'],
    ],
    driver: 'while _open():\n    _m = _next()\n    if _m.lots:\n        place(_m)\n    else:\n        cancel(_m.id)\n    if _asks():\n        _told(best(_side()))\n    _done()\n',
    start: `# Everybody who waits, in the order they came.
waiting = []

class Waiting:
    def __init__(self, order, left):
        self.id = order.id
        self.side = order.side
        self.price = order.price
        self.left = left

def first(side):
    # the best price of this side, and the oldest order at that price
    found = None
    for w in waiting:
        if w.side == side:
            if found is None or (w.price < found.price if side == 'sell' else w.price > found.price):
                found = w
    return found

def place(order):
    left = order.lots
    while left:
        other = first('sell' if order.side == 'buy' else 'buy')
        if other is None or (other.price > order.price if order.side == 'buy' else other.price < order.price):
            break
        lots = min(left, other.left)
        trade(other.id, other.price, lots)
        left -= lots
        other.left -= lots
        if other.left == 0:
            waiting.remove(other)
    if left:
        waiting.append(Waiting(order, left))

def cancel(id):
    for w in waiting:
        if w.id == id:
            waiting.remove(w)
            break

def best(side):
    top = first(side)
    if top is None:
        return None
    return top.price, sum(w.left for w in waiting if w.side == side and w.price == top.price)
`,
    setup(r, w) {
      const n = [40, 1000, 10000][w], live = [14, 140, 4000][w], every = [900, 220, 70][w], deeds = crowd(r, n, live, { hit: [.25, .14, .06][w], big: [14, 24, 40][w], sweep: [.1, .1, .03][w], back: .015 }), msgs: Msg[] = []; let t = 300, left = 0;
      // Quiet minutes and busy ones take turns. In a busy one the messages come twice as fast.
      let busy = false; for (const d of deeds) { if (left-- <= 0) { busy = !busy; left = some(r, 20, 90) } t += r.rnd() * 2 * every * (busy ? .6 : 1.4); msgs.push({ d, at: Math.round(t), ask: r.rnd() < .12 ? some(r, 0, 1) : -1, h: new Host('order', d.cancel ? { id: d.id, lots: 0 } : { id: d.id, side: SIDES[d.side], price: d.price, lots: d.lots }) }) }
      r.world = { msgs, i: 0, book: new Book(), cur: null, left: 0, first: false, closed: 0, bad: '', wrong: 0, look: null as Look | null, stuck: false, hist: [] as number[], trades: 0 }; r.total = n; r.dawn = Math.round(t * 1.25 + 60000);
    },
    api: r => {
      const w = () => r.world, wrong = (why: string) => { if (w().bad) return; w().bad = why; w().wrong++; r.blame(why) };
      const see = (side: number, price: number, id: number, text: (size: number, place: number) => string, bad = -1) => { const s = w(); if (s.stuck) return; const a = around(s.book, side, price, id, bad); if (bad >= 0) s.stuck = true; s.look = { label: text(a.size, a.from + a.at + 1), v: a.v, mark: a.at >= 0 && a.at < a.v.length ? [a.at] : [], bad: a.bad >= 0 && a.bad < a.v.length && bad >= 0 ? [a.bad] : [] } };
      const due = (): Fill | null => { const s = w(), d: Deed = s.cur.d; if (d.cancel || !s.left || !s.book.meets(d.side, d.price)) return null; const p = s.book.top[1 - d.side], o: Ord = s.book.q[1 - d.side].get(p).values().next().value; return { id: o.id, price: p, lots: Math.min(o.lots, s.left) } };
      return {
        _open: () => r.left > 0,
        _next: () => { const s = w(), m: Msg = s.msgs[s.i++]; rest(r, m.at); s.cur = m; s.left = m.d.cancel ? 0 : m.d.lots; s.bad = ''; s.first = true; return m.h },
        trade: (_v, [i, p, l]) => {
          const s = w(), id = int(i, 'the id', 0), price = int(p, 'the price'), lots = int(l, 'the lots', 1); if (!s.cur) raise('RuntimeError', 'trade() is for place(). There is no new order yet'); r.spend(2); if (s.bad) return null; const f = due(), d: Deed = s.cur.d, o: Ord | undefined = s.book.all.get(id);
          if (!f) { wrong(d.cancel ? `trade() was called while order ${d.id} was only taken back` : `order ${d.id} traded with ${id}, but ${s.left ? 'nobody is left at a price that it accepts' : 'it had no lots left'}`); return null }
          if (id !== f.id) { const why = !o ? `order ${id} is not waiting any more. Order ${f.id} was next, at ${f.price}` : o.side === d.side ? `order ${id} wants to ${SIDES[o.side]} too. Order ${f.id} was next` : o.price !== f.price ? `order ${id} waits at ${o.price}, but order ${f.id} has the better price, ${f.price}` : `order ${id} traded, but order ${f.id} stood in line before it at ${f.price}`; { const here = !!o && o.price === f.price && o.side !== d.side; see(1 - d.side, f.price, f.id, () => here ? `WRONG at ${f.price}: red traded (${id}), but bright was before it in line (${f.id})` : `WRONG: order ${id} traded, but bright was next (${f.id}, at the better price ${f.price})`, here ? id : 0) }; wrong(why); return null }
          if (price !== f.price) { wrong(`order ${id} waited at ${f.price}, so the trade is at ${f.price}, not at ${price}`); return null }
          if (lots !== f.lots) { wrong(`order ${id} and the new order ${d.id} can trade ${f.lots} lots now, not ${lots}`); return null }
          if (s.first) { s.first = false; see(1 - d.side, price, id, size => `The ${SIDES[1 - d.side]} queue at ${price}: ${size} orders. Bright: first in line, trading now`) }
          s.book.take(o, lots); s.left -= lots; s.trades++; if (s.trades % 3 === 0) r.emit('link', { road: id % 40, n: (id * 7) % 40 }); return null;
        },
        _asks: () => w().cur.ask >= 0,
        _side: () => { finish(); return SIDES[w().cur.ask] },
        _told: (_v, [x]) => { const s = w(), t = s.book.best(s.cur.ask), a = x instanceof Tuple || x instanceof List ? x.a : null; r.spend(1); if (t ? !a || a.length !== 2 || a[0] !== t[0] || a[1] !== t[1] : x !== null) wrong(`best('${SIDES[s.cur.ask]}') said ${_v.repr(x ?? null).slice(0, 24)}, but the book has ${t ? `(${t[0]}, ${t[1]})` : 'nobody there'}`); return null },
        _done: vm => { const s = w(), m: Msg = s.cur; finish(); keep(s.hist, vm.now - m.at, 70); s.cur = null; if (s.bad) { r.lost++; r.emit('lost', { road: m.d.id % 40 }) } else if (vm.now > m.at + PATIENCE) { r.late++; r.blame(`message ${s.i} had to wait ${vm.now - m.at} ticks`); r.emit('send', { road: m.d.id % 40, late: true }) } else { r.good++; if (s.i % 4 === 0 || s.msgs.length < 99) r.emit('send', { road: m.d.id % 40, late: false }) } return null },
      };
      /** Brings the true book to the state after this message. Anything the player left out is a mistake. */
      function finish() {
        const s = w(), d: Deed = s.cur.d; if (s.closed === s.i) return; s.closed = s.i;
        for (let f = due(); f; f = due()) { if (!s.bad) { see(1 - d.side, f.price, f.id, () => `WRONG. Order ${d.id} at ${d.price} met order ${f!.id} (red) at ${f!.price}, and nobody traded`, f.id); wrong(`order ${d.id} met order ${f.id} at ${f.price}, and they did not trade`) } s.book.take(s.book.all.get(f.id), f.lots); s.left -= f.lots }
        if (d.cancel) { const o: Ord | undefined = s.book.all.get(d.id); if (o) { see(o.side, o.price, o.id, (size, at) => `The ${SIDES[o.side]} queue at ${o.price}: ${size} orders. Bright: number ${at}, who leaves now`); s.book.take(o, o.lots) } }
        else if (s.left) { s.book.add({ id: d.id, side: d.side, price: d.price, lots: s.left }); see(d.side, d.price, d.id, (size, at) => `The ${SIDES[d.side]} queue at ${d.price}: ${size} orders. Bright: a new one, at the end`); s.left = 0 }
      }
    },
    judge: r => r.world.wrong ? `${r.world.wrong} message${r.world.wrong === 1 ? '' : 's'} ended with a wrong trade or a wrong price on the wall` : '',
    view: r => {
      const s = r.world, b: Book = s.book, lv = (k: number) => [...b.sum[k]].sort((x, y) => k === BUY ? y[0] - x[0] : x[0] - y[0]).slice(0, 7), buy = lv(BUY).reverse(), all = [...buy, ...lv(SELL)];
      const out: Panel[] = [{ kind: 'bars', label: `Lots that wait at each price: ${buy.length} prices to buy, then to sell. Bright: the best two. ${b.all.size} orders`, v: all.map(x => x[1]), names: all.map(x => String(x[0])), mark: [buy.length - 1, buy.length].filter(i => i >= 0 && i < all.length) }];
      if (s.look) out.push({ kind: 'cells', label: s.look.label, v: s.look.v, mark: s.look.mark, bad: s.look.bad });
      out.push({ kind: 'line', label: `Ticks from the arrival of a message until it was done. The line is ${PATIENCE}`, v: s.hist.length ? s.hist.slice() : [0], limit: PATIENCE, max: Math.max(PATIENCE * 1.2, ...s.hist) }); return out;
    },
    hints: ['Look at the lowest panel. When the queues get long, every message takes longer, even the ones that change almost nothing. Which of your three functions walks along people it does not need?',
      'Nine out of ten questions are about the same few things: the best price, the first order at that price, and one order by its id. Could each of them have its own way in, instead of one long list for all?',
      'Keep one queue for each price. Keep the number of lots at each price as a running total. Then only one problem is left: somebody in the middle of a long queue leaves. Do you have to walk to them? What if the id leads straight there? Or what if they only take off their hat, and you notice when they reach the front?',
      '# levels[side][price] -> a line of orders, and .lots, the total\n# orders[id] -> the order\n#\n# def cancel(id):\n#     order = orders.pop(id, None)\n#     if order: take it out of its line ... without a search\n#\n# A dict remembers the order in which keys were added.\n# next(iter(line)) is the first one, del line[id] costs 1 tick.'],
    card: { name: 'Matching engine: price-time priority', plain: 'A book of queues, one for each price. The best price trades first, and at one price the oldest order trades first. An index by id lets anybody leave the middle of a queue in constant time.', work: 'Most stock and futures exchanges match like this, also called FIFO. Some futures markets share a trade out by size instead (pro rata). Real engines use linked lists of orders inside each price, a table from id to order, and an array or tree of prices, because far more orders are cancelled than traded. The simulation leaves out hidden and iceberg orders, auctions, and protection against trading with yourself. On many exchanges, making an order smaller keeps its place, and making it bigger or changing its price sends it to the back.', practise: 'LeetCode 146 (LRU Cache) has the same heart: a table that points into a linked list. Then 1801 (Number of Orders in the Backlog)', say: 'Design a limit order book. What does each operation cost: add, cancel, trade, and best price?', twist: 'Let the owner change an order: fewer lots keeps the place in line, more lots loses it. Which of your parts must change?' },
    found: ['Viggo Stahl reads the whole book, front to back, in one minute. "Everybody in their place," he says. "You would not believe how rare that is."', 'Through the tall window you can see far out over the water. A light blinks there, stops, and blinks again. Viggo does not turn round. "It has good timing," he says. "I give it that."'],
  },
  {
    id: 'from-the-tape', title: 'From the tape', place: 'network', storm: .5, words: ['Saw a true price', 'Wrong or dark wall', 'Still to come'],
    job: 'Show the true price, or show nothing', need: [1, .85, .85], sizes: ['60 packets, 30 looks', '1,500 packets, 300 looks', '6,000 packets, 1,000 looks, storm'], par: 202376,
    brief: ['The old hall across the harbour has a much bigger book, and its machine never stopped. It tells everything that happens there on a tape, one small packet after another: an order was added, traded, or taken back. The packets have numbers, .seq, from 1 on. From them, Viggo rebuilds the whole book on this side and writes the best prices on his wall.',
      'The tape comes over two lines, A and B, with the same packets on both. The lines lose packets, each its own. A packet comes at most 800 ticks later on one line than on the other, and on one line they always come in order. If both lines lose the same packet, it never comes again. But you can ask for a snapshot: the whole book, as it was at one moment. It takes about 3,500 ticks, and the tape does not wait for it.',
      'Traders look at the wall at any time. What they see must have been true at some moment in the last 3,000 ticks: both prices, and how many lots wait there. A dark wall costs a customer. A wrong price costs the customer money, and Viggo allows 20 of those in one night.'],
    calls: [
      ['is_open()', 'free', 'True while traders are still going to look'],
      ['listen()', '2 ticks and the wait', 'The next packet: .line, .seq and .kind, which is \'add\' (.id, .side, .price, .lots), \'trade\' (.id, .lots: so many of its lots are gone), \'cancel\' (.id: the rest is gone) or \'snapshot\'. After 500 quiet ticks it returns None'],
      ['show(bid, bid_lots, ask, ask_lots)', '2 ticks', 'Write on the wall: the best price to buy and all lots there, the best price to sell and all lots there'],
      ['hide()', '2 ticks', 'Make the wall dark. That is honest, but nobody can trade'],
      ['ask_snapshot()', '10 ticks', 'Order a snapshot. It comes through listen(), with .orders, a list of (id, side, price, lots), and .seq, the last packet that is already in it. Only one can be on its way'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    start: `# Line A tells everything that happens. Follow it and keep the book.
orders = {}                         # id -> (side, price, lots)
levels = {'buy': {}, 'sell': {}}    # side -> price -> all lots there

def change(side, price, lots):
    level = levels[side]
    level[price] = level.get(price, 0) + lots
    if level[price] == 0:
        del level[price]

def follow(p):
    if p.kind == 'add':
        orders[p.id] = (p.side, p.price, p.lots)
        change(p.side, p.price, p.lots)
    elif p.id in orders:
        side, price, lots = orders.pop(p.id)
        gone = lots if p.kind == 'cancel' else min(p.lots, lots)
        change(side, price, -gone)
        if lots > gone:
            orders[p.id] = (side, price, lots - gone)

def write():
    buy, sell = levels['buy'], levels['sell']
    if buy and sell:
        bid, ask = max(buy), min(sell)
        show(bid, buy[bid], ask, sell[ask])

while is_open():
    p = listen()
    if p and p.line == 'A':
        follow(p)
        write()
`,
    setup(r, w) {
      const n = [60, 1500, 6000][w], looks = [30, 300, 1000][w], every = [260, 150, 110][w], deeds = crowd(r, n, [24, 60, 110][w], { hit: .18, big: 14, sweep: .12, back: 0 }), b = new Book(), tape: Tape[] = [], posts: Post[] = []; let t = 200;
      const say = (kind: string, f: Record<string, Val>) => { t += 1 + r.rnd() * 2 * every * (Math.floor(t / 9000) % 3 === 1 ? .4 : 1.3); const x = [b.best(BUY), b.best(SELL)]; tape.push({ seq: tape.length + 1, at: Math.round(t), f: { kind, ...f }, top: x.flatMap(y => y ?? [null, null]) }) };
      for (const d of deeds) { if (tape.length >= n) break; if (d.cancel) { const o = b.all.get(d.id); if (!o) continue; b.take(o, o.lots); say('cancel', { id: d.id }); continue }
        const o: Ord = { ...d }; while (o.lots > 0 && b.meets(o.side, o.price)) { const p = b.top[1 - o.side]!, x = b.q[1 - o.side].get(p)!.values().next().value!, k = Math.min(o.lots, x.lots); o.lots -= k; b.take(x, k); say('trade', { id: x.id, lots: k }) } if (o.lots > 0) { b.add(o); say('add', { id: o.id, side: SIDES[o.side], price: o.price, lots: o.lots }) } }
      const N = tape.length, lost = [new Set<number>(), new Set<number>()], one = [0, .006, .012][w];
      // In a storm one line falls silent for a while, then the other.
      const cut = w ? [0, 1].map(l => { const at = Math.floor(N * (l ? .6 : .22) + r.rnd() * N * .08); return [at, at + Math.floor(N * [0, .06, .05][w])] }) : [[0, 0], [0, 0]];
      for (let i = 12; i < N - 12; i++) for (const l of [0, 1]) if (r.rnd() < one && !(i >= cut[1 - l][0] && i < cut[1 - l][1] && r.rnd() < .8)) lost[l].add(i);
      const H = [0, 2, 8][w]; for (let k = 0; k < H; k++) { const at = Math.floor(N * (.06 + (k + r.rnd() * .7) / H * .9)), len = some(r, 1, k % 2 ? 9 : 2); for (let i = at; i < at + len && i < N - 12; i++) { lost[0].add(i); lost[1].add(i) } }
      for (const l of [0, 1]) { let last = 0, late = false, turn = 0; for (let i = 0; i < N; i++) { if (turn-- <= 0) { late = w > 0 && r.rnd() < .3; turn = some(r, 60, 200) } const at = Math.max(last + 1, Math.round(tape[i].at + 100 + (l !== +late ? 250 + r.rnd() * 350 : r.rnd() * 60))); if (lost[l].has(i) || i >= cut[l][0] && i < cut[l][1]) continue; last = at; posts.push({ at, line: 'AB'[l], t: tape[i], h: new Host('packet', { line: 'AB'[l], seq: i + 1, ...tape[i].f }) }) } }
      posts.sort((a, b) => a.at - b.at); const from = tape[Math.min(11, N - 1)].at + 1200, end = tape[N - 1].at; const eyes = Array.from({ length: looks }, () => Math.round(from + r.rnd() * (end - from))).sort((a, b) => a - b);
      r.total = looks; r.dawn = Math.round(end * 1.1 + 40000); r.world = { tape, posts, i: 0, eyes, e: 0, wall: null, wrong: 0, dark: 0, snap: null, snaps: 0, last: [] as { s: string; bad: boolean; dim: boolean }[], first: null, got: new Map<number, number>(), top: 0 };
    },
    api: r => {
      const w = () => r.world;
      /** The last packet that had left the exchange at a moment, or -1. */
      const upto = (t: number) => { const a: Tape[] = w().tape; let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].at <= t) lo = m + 1; else hi = m } return lo - 1 };
      const same = (a: any[], b: any[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
      const look = () => {
        const s = w(); while (s.e < s.eyes.length && s.eyes[s.e] <= r.vm.now) {
          const t = s.eyes[s.e++], k = upto(t), wall = s.wall, tr = s.tape[k].top;
          if (!wall) { r.late++; s.dark++; keep(s.last, { s: 'dark', bad: false, dim: true }, 18); r.blame('a trader looked, and the wall was dark'); r.emit('dark', { road: s.e % 40 }); continue }
          let i = k, ok = false; for (; i >= 0; i--) { if (same(s.tape[i].top, wall)) { ok = true; break } if (s.tape[i].at < t - FRESH) break }
          if (ok) { r.good++; keep(s.last, { s: String(wall[0]), bad: false, dim: false }, 18); r.emit('light', { road: s.e % 40 }); r.emit('send', { road: s.e % 40, late: false }) }
          else { r.lost++; s.wrong++; const old = s.tape.slice(Math.max(0, i - 400), i + 1).some((x: Tape) => same(x.top, wall)); keep(s.last, { s: String(wall[0]), bad: true, dim: false }, 18); const why = `the wall said ${wall[1]} lots at ${wall[0]} and ${wall[3]} at ${wall[2]}. True was ${tr[1]} at ${tr[0]} and ${tr[3]} at ${tr[2]}${old ? '. It was true once, but too long ago' : ''}`; s.first ??= { wall, tr, old }; r.blame(why); r.emit('lost', { road: s.e % 40 }) }
        }
      };
      return {
        clock: () => { look(); return r.vm.now },
        is_open: () => { look(); return r.left > 0 },
        listen: vm => {
          const s = w(); r.spend(2); look(); if (r.left <= 0) return null; let p: Post | undefined = s.posts[s.i]; const snap = s.snap && (!p || s.snap.at <= p.at); if (snap) p = s.snap;
          if (!p || p.at > vm.now + 500) { rest(r, vm.now + 500); look(); return null }
          rest(r, p.at); look(); if (snap) s.snap = null; else { s.i++; const q = p.t!.seq; s.got.set(q, (s.got.get(q) ?? 0) | (p.line === 'A' ? 1 : 2)); s.top = Math.max(s.top, q); if (s.i % 40 === 0 || s.tape.length < 99) r.emit('link', { road: q % 40, n: 0 }) } return p.h;
        },
        show: (_v, a) => { const v = a.map((x, i) => x === null ? null : int(x, ['bid', 'bid_lots', 'ask', 'ask_lots'][i], 0)); look(); r.spend(2); look(); w().wall = v; return null },
        hide: () => { look(); r.spend(2); w().wall = null; return null },
        ask_snapshot: vm => {
          const s = w(); r.spend(10); look(); if (s.snap) return null; s.snaps++; const k = upto(vm.now + BLIND), b = new Book(); for (let i = 0; i <= k; i++) { const f = s.tape[i].f; if (f.kind === 'add') b.add({ id: f.id, side: SIDES.indexOf(f.side), price: f.price, lots: f.lots }); else { const o = b.all.get(f.id)!; b.take(o, f.kind === 'cancel' ? o.lots : f.lots) } }
          s.snap = { at: vm.now + SNAP, line: '', t: null, h: new Host('packet', { line: null, seq: k + 1, kind: 'snapshot', orders: new List([...b.all.values()].map(o => new Tuple([o.id, SIDES[o.side], o.price, o.lots]))) }) }; r.emit('fetch', { n: 1 }); return null;
        },
      };
    },
    judge: r => { const s = r.world; return s.wrong > ALLOWED ? `${s.wrong} traders saw a wrong price. Viggo allows ${ALLOWED}` : '' },
    view: r => {
      const s = r.world, hi = s.top, from = Math.max(1, hi - 17), ids = Array.from({ length: Math.min(18, hi - from + 1) }, (_, i) => from + i), g = ids.map(i => s.got.get(i) ?? 0), f = s.first, w = s.wall, k = s.tape.findIndex((x: Tape) => x.at > r.vm.now), tr = s.tape[(k < 0 ? s.tape.length : k || 1) - 1].top;
      return [
        { kind: 'cells', label: `Last packets, by .seq. Grey: came on one line so far. Red: on none. Snapshots asked: ${s.snaps}`, v: ids, dim: ids.flatMap((_, i) => g[i] === 1 || g[i] === 2 ? [i] : []), bad: ids.flatMap((_, i) => g[i] ? [] : [i]) },
        f ? { kind: 'cells', label: `First WRONG look: your wall (price, lots, price, lots), then the truth${f.old ? '. Yours was too old' : ''}`, v: [...f.wall, '|', ...f.tr], bad: [0, 1, 2, 3].filter(i => f.wall[i] !== f.tr[i]), mark: [5, 6, 7, 8] } : { kind: 'cells', label: 'Your wall: best to buy and its lots, best to sell and its lots. Then the truth, right now', v: [...(w ?? ['dark', '', '', '']), '|', ...tr], mark: [5, 6, 7, 8], dim: w ? [] : [0, 1, 2, 3] },
        { kind: 'cells', label: `What the last traders saw. Red: a wrong price, ${s.wrong} so far, ${ALLOWED} allowed. Grey: dark, ${s.dark} so far`, v: s.last.map((x: any) => x.s), bad: s.last.flatMap((x: any, i: number) => x.bad ? [i] : []), dim: s.last.flatMap((x: any, i: number) => x.dim ? [i] : []) },
      ];
    },
    hints: ['Look at the panel with the first wrong look. The prices may even be right while the lots are not. Now look at the packets: some numbers never came on line A. What stays in your book for ever when a cancel is lost?',
      'The numbers tell you exactly what is missing. Most of the time the other line still has it, only a little later. What should happen to packet 57 while you wait for packet 56? And what must not happen when packet 56 comes twice?',
      'Sometimes both lines lost it. You know this when the missing packet did not come for more than 800 ticks. From then on your book is a guess, so make the wall dark and ask for a snapshot. While it is on its way, the tape goes on. The snapshot shows the book as it was after packet .seq. Which of the packets that came in the meantime are already in it, and which are not?',
      `want = 1       # the next number that fits on the book
early = {}     # seq -> packet that came too soon

# for each packet:
#     p.seq < want    already in the book, forget it
#     otherwise       early[p.seq] = p
#     while want in early:
#         follow it, want += 1
#
# for a snapshot (if p.seq >= want - 1):
#     clear the book, fill it from p.orders
#     want = ...
#     and the packets in early?
#
# early is not empty for more than 800 ticks? hide() and ...`],
    card: { name: 'Feed handler: gap detection, A/B arbitration, snapshot recovery', plain: 'Every message has a sequence number. Take each one from whichever line is first, hold back what comes too early, and when a gap cannot be filled, load a snapshot and replay the messages after it.', work: 'Exchanges send market data over UDP multicast on two lines, and nobody sends a lost packet again by itself. Trading firms do this in every feed handler, and mark the book as stale during a gap. Databases copy to a new replica in the same way: a snapshot, then the log from that point on. Real feeds put many messages in one packet, send heartbeats so that you notice a loss in a quiet minute, and often offer a small resend service next to the snapshots. Tonight a snapshot comes only when you ask. Many real ones are sent round and round on their own line.', practise: 'Write a small script that saves 10,000 numbered events, drops 1% from each of two copies, shuffles the timing, and rebuilds the list. Then add a stretch that both copies lose', say: 'You receive message 1,005 while you wait for 1,003. What do you do in the next millisecond, and what after a second?', twist: 'The market goes quiet right after a lost packet. Nothing new comes, so nothing shows the gap. How would you notice?' },
    found: ['A few times tonight the wall was dark, and nobody complained. "An empty wall is a price too," says Viggo. "It means: ask me later."', 'In the box with the old tapes there is one that nobody here can read. Somebody wrote on the lid: "Not ours. From the light. Keep it."'],
  },
  {
    id: 'both-sides', title: 'Both sides', place: 'office', storm: .3, words: ['Goods with a gain', 'Goods with a loss', 'Still to come'],
    job: 'Always offer to buy and to sell, and end with a gain', need: [.6, .67, .75], sizes: ['5 calm goods', '30 goods', '120 goods, wild hours'], par: 85640,
    brief: ['"A market needs somebody who always says yes," says Viggo. "Tonight that is us." For one good after another, you name two prices on every beat: the price at which you buy one lot, and the price at which you sell one. Whoever comes to the counter may take one of them. The gap between the two is your pay: tonight one tick is one coin.',
      'Your wall shows the price as it was 4 beats ago. Most visitors do not know more than you. They want to trade and accept a price that is a little worse than the true one. How much worse depends on the hour: only a little when the price is calm, a lot when it is wild. But some visitors have a faster ship. They know the price of right now, and they come only when you are wrong.',
      'Each good is traded for 200 beats. Then the lots you still hold, or still owe, must go in a hurry: the first costs you 6 coins, the second 12, the third 18, and so on. If you ever hold or owe more than 10 lots, Viggo closes the counter for that good, and it counts as lost. A good is won if you end with 30 coins or more.'],
    calls: [
      ['quote(market)', 'you write this', 'Called on every beat. Return (bid, ask) in whole ticks: you buy one lot at bid or sell one at ask. None instead of a price means: not on this side'],
      ['market.seen', 'part of market', 'The price on the wall. It was true 4 beats ago'],
      ['market.position', 'part of market', 'Lots you hold. Below 0: lots you have sold and still owe'],
      ['market.beat', 'part of market', 'Counts from 0 to 199. At 0 a new good begins, with a new price'],
      ['market.last', 'part of market', 'What happened on the beat before: \'bought\', \'sold\', \'both\' or None, seen from your side'],
      ['market.coins', 'part of market', 'Your coins from this good so far, without the lots you hold'],
    ],
    driver: 'while _open():\n    _take(quote(_beat()))\n',
    start: `# A little below the wall, a little above. The gap is the pay.
def quote(market):
    bid = market.seen - 3 if market.position < 8 else None
    ask = market.seen + 3 if market.position > -8 else None
    return bid, ask
`,
    setup(r, w) {
      const n = [5, 30, 120][w]; r.total = n; r.dawn = n * 200 * 400 + 1e6; r.world = { wave: w, n: 0, t: 0, V: 0, path: [], seen: [], pos: 0, coins: 0, wild: false, left: 0, last: null, deals: [] as Deal[], marks: [] as number[], done: [] as number[], bound: 0, sum: 0, name: GOODS[0], shuts: 0, open: false };
    },
    api: r => {
      const w = () => r.world;
      return {
        _open: () => r.left > 0,
        _beat: () => {
          const s = w(); if (!s.open) { s.open = true; s.t = 0; s.V = some(r, 500, 1500); s.path = Array(LAG + 1).fill(s.V); s.pos = s.coins = 0; s.last = null; s.left = 0; s.deals = []; s.name = GOODS[s.n % GOODS.length] }
          // Calm and wild spells take turns, each for as long as it likes.
          if (s.left-- <= 0) { s.wild = s.wave > 0 && r.rnd() < .33; s.left = some(r, 25, 65) }
          s.V += Math.round((r.rnd() + r.rnd() + r.rnd() - 1.5) * 2 * (s.wild ? 4.5 : s.wave ? .5 : .35)); s.path.push(s.V);
          for (const d of s.deals) if (d.after === null && s.t >= d.t + LAG) { d.after = (d.buy ? 1 : -1) * (s.V - d.price); keep(s.marks, d.after, 18) } s.deals = s.deals.filter((d: Deal) => d.after === null);
          return new Host('market', { good: s.name, seen: s.path[s.path.length - 1 - LAG], position: s.pos, beat: s.t, last: s.last, coins: s.coins });
        },
        _take: (vm, [x]) => {
          const s = w(), a = x instanceof Tuple || x instanceof List ? x.a : null; if (!a || a.length !== 2) raise('TypeError', `quote() must return two prices, such as (${s.path[s.path.length - 1 - LAG] - 5}, ${s.path[s.path.length - 1 - LAG] + 5}). It returned ${vm.repr(x ?? null).slice(0, 30)}`);
          const [bid, ask] = a!.map((v, i) => { const what = i ? 'the price to sell' : 'the price to buy'; if (v instanceof Flt) raise('TypeError', `${what} must be a whole number of ticks, not ${vm.repr(v)}. Use round()`); return v === null ? null : int(v, what, 0, 1e6) }); if (bid !== null && ask !== null && bid >= ask) raise('ValueError', `your price to buy (${bid}) must be lower than your price to sell (${ask}), or one visitor can take both`);
          r.spend(1); const was = s.pos; let sold = false, bought = false; const deal = (buy: boolean, price: number) => { s.coins += buy ? -price : price; s.pos += buy ? 1 : -1; if (buy) bought = true; else sold = true; s.deals.push({ t: s.t, price, buy, after: null }) };
          const u = r.rnd(), side = r.rnd() < .5, w1 = 1 + Math.floor(r.rnd() * (s.wild ? 23 : 6)), f = r.rnd();
          if (u < .75) { s.bound += w1; if (side) { if (ask !== null && ask <= s.V + w1) deal(false, ask) } else if (bid !== null && bid >= s.V - w1) deal(true, bid) }
          if (f < (s.wild ? .8 : s.wave ? .3 : .15)) { if (ask !== null && ask < s.V) deal(false, ask); else if (bid !== null && bid > s.V) deal(true, bid) }
          s.last = bought && sold ? 'both' : bought ? 'bought' : sold ? 'sold' : null; s.t++; if (s.pos !== was && s.t % 5 === 0) r.emit('pay', { road: s.t % 40 });
          const over = Math.abs(s.pos) > MOST; if (s.t < 200 && !over) return null;
          const gain = Math.round(s.coins + s.pos * s.V - clear(s.pos)); s.open = false; s.n++; s.sum += gain; s.done.push(over ? Math.min(gain, 0) : gain);
          if (!over && gain >= GOAL) { r.good++; r.emit('send', { road: s.n % 40, late: false }) } else { r.lost++; r.emit('lost', { road: s.n % 40 }); r.blame(over ? `${s.name}: after ${s.t} beats you ${s.pos > 0 ? 'held' : 'owed'} ${Math.abs(s.pos)} lots, and Viggo closed the counter` : `${s.name} ended with ${gain} coins${s.pos ? `, with ${Math.abs(s.pos)} lots ${s.pos > 0 ? 'left' : 'owed'} at the end` : ''}`) } if (over) s.shuts++; return null;
        },
      };
    },
    score: r => Math.max(0, r.world.bound - r.world.sum), unit: 'coins left on the table',
    view: r => {
      const s = r.world, d: number[] = s.done.slice(-24), from = s.done.length - d.length, p: number[] = s.path.slice(-60), wall = p.map((_, i) => s.path[Math.max(0, s.path.length - p.length + i - LAG)] as number), low = Math.min(...p, ...wall);
      return [
        { kind: 'line', label: `${s.name}: ticks above its low, true and on your wall. Lots you ${s.pos < 0 ? 'owe' : 'hold'}: ${Math.abs(s.pos)}, at most ${MOST}`, v: p.length ? p.map(x => x - low) : [0], v2: wall.map(x => x - low) },
        { kind: 'cells', label: 'Your last trades: coins won or lost 4 beats later. Red: the visitor knew more than you', v: s.marks.map((x: number) => (x > 0 ? '+' : '') + x), bad: s.marks.flatMap((x: number, i: number) => x < 0 ? [i] : []) },
        { kind: 'bars', label: `Coins from each good, ${GOAL} needed. Red: not won. The counter was closed ${s.shuts} times`, v: d.map(x => Math.max(0, x)), names: d.map((_, i) => String(from + i + 1)), least: true, limit: GOAL, max: Math.max(300, ...d), bad: d.flatMap((x, i) => x < GOAL ? [i] : []) },
      ];
    },
    hints: ['Look at the middle panel. Each number is one trade, 4 beats later. In a calm hour most are small gains. In a wild hour a few red ones eat all of them. The same gap between your prices cannot be right for both.',
      'What can you see on the wall that tells you which kind of hour it is? And look at your lots: when you hold 7 of them and the price falls by 10, how much did you just lose, without a single new trade?',
      'Two separate steps. First the gap: keep the last few prices of the wall and measure how far they move from beat to beat. Wide when they jump, narrow when they rest. Then the middle: it does not have to be the price on the wall. If you hold too much, what happens when you move both prices down a little?',
      'def quote(market):\n    # at beat 0: forget the old good\n    # remember market.seen, keep the last 10 or so\n    move = ...      # average step between two beats\n    half = ...      # a small number, and more when move is big\n    middle = ...    # market.seen, shifted against market.position\n    return round(middle - half), round(middle + half)'],
    card: { name: 'Market making: spread, inventory skew, adverse selection', plain: 'You earn the spread from people who do not know more than you, and lose to those who do. So quote wider when the price moves fast, and shift both prices against the lots you hold.', work: 'The loss to better informed traders is called adverse selection. Firms measure it as you did on the board: the price some time after each fill, called markout. Shifting the quotes against your position is called skew. The models of Glosten and Milgrom (spread) and of Avellaneda and Stoikov (inventory) describe both. The simulation leaves out other market makers, queues, fees, bigger orders, and prices that jump further than any spread. It is a game about an idea, not advice.', practise: 'Take the game apart: write a small simulation with one informed visitor in five, and find the spread at which a market maker breaks even. Then change one in five to one in two', say: 'You have just been filled on your bid three times in a row. What does that tell you, and what do you do with both of your quotes?', twist: 'A fill is news as well. If somebody buys from you in a wild hour, the true price is probably higher than your wall says. How far would you move after one fill, and for how long?' },
    found: ['In the morning the counter has bought and sold thousands of lots, and it holds almost none of them. "That is the art," says Viggo. "To touch everything and to keep nothing."', 'He writes the result in a small grey book. The page before is many years old. It ends in the middle of a number.'],
  },
  {
    id: 'place-in-line', title: 'Place in line', place: 'yard', storm: .5, words: ['Done in time', 'Not finished', 'Still to come'],
    job: 'Do every errand for less than the counter price', need: [1, .98, .98], sizes: ['12 errands, calm', '250 errands', '700 errands, prices on the run'], par: 26821,
    brief: ['Merchants send you with errands: buy 4 lots, or sell 2, before so many beats are over. There are two ways. You can go to the other side of the board and take a waiting lot at once, at its price, and Viggo wants a fee of 3 coins for it. Or you stand in line on your own side, at a price one tick better, and wait until somebody takes yours. Then Viggo pays you 2 coins, because people like you make the market. One tick is 10 coins.',
      'At one price, the first in line goes first. New lots join at the end. People in front of you trade or lose patience, and you move up. When a queue is empty, the price moves by one tick. If it moves away from you, your lots wait at a price that nobody wants any more. Your orders need half a beat to reach the board, and by then it may look different.',
      'Every errand must be finished in time. Viggo compares you with a clerk who takes everything on the first beat. He wants to see what you save for each lot, over the whole night. The number is on the board.'],
    calls: [
      ['turn(job)', 'you write this', 'Called on every beat while an errand is open'],
      ['job.lots, job.beats', 'part of job', 'Lots still missing, and beats left. On the last beat job.beats is 1'],
      ['job.near, job.near_lots', 'part of job', 'The best price on your own side, where you can stand in line, and all lots in that line'],
      ['job.far, job.far_lots', 'part of job', 'The best price on the other side, which you can take, and how many lots wait there'],
      ['job.waiting, job.ahead', 'part of job', 'The price at which your own lots stand in line, and the lots in front of them. Both None if you do not wait'],
      ['job.side, job.id', 'part of job', '\'buy\' or \'sell\', and the number of the errand'],
      ['send(price, lots, kind=\'limit\')', '2 ticks', 'Send an order. kind \'now\': take what is there at this price or better, the rest of the order is thrown away. kind \'wait\': only stand in line. If it would trade at once, it is refused. kind \'limit\': take what is there, and the rest stands in line'],
      ['pull()', '2 ticks', 'Take all your waiting lots out of the line. It arrives before the orders you send after it'],
    ],
    driver: 'while _open():\n    turn(_beat())\n    _after()\n',
    start: `# Stand in line at the good price. When the time is nearly over, take what is there.
def turn(job):
    if job.beats <= 2:
        pull()
        send(job.far, job.lots, 'limit')
    elif job.waiting is None:
        send(job.near, job.lots, 'limit')
`,
    setup(r, w) {
      const n = [12, 250, 700][w]; r.total = n; r.dawn = n * 60 * 300 + 1e6; r.world = { wave: w, n: 0, s: null, saved: 0, lots: 0, want: [4, 6, 7][w], done: [] as number[], q: [] as any[], left: 0, maker: 0, taker: 0, back: 0, refused: 0 };
    },
    api: r => {
      const w = () => r.world, abs = (p: number) => w().base + (w().buy ? p : -p), rel = (p: number) => w().buy ? p - w().base : w().base - p;
      const open = (f: string) => { const s = w(); if (!s.s || !s.mine) raise('RuntimeError', `${f}() works inside turn(job), while an errand is open`); return s };
      return {
        _open: () => r.left > 0,
        _beat: () => {
          const s = w(); for (; ;) { if (!s.s) { s.buy = r.rnd() < .5; s.base = some(r, 300, 900); s.k = some(r, 1, 6); s.s = new Street(r.rnd, s.k, s.wave > 0); s.left = some(r, 30, 60); s.first = null; s.id = ++s.n; s.was = [] }
          const x: Street = s.s; x.half(); s.first ??= x.ask; if (x.done >= s.k) { finish(); if (r.left <= 0) return null; continue } const m = x.mine()[0]; s.q = []; s.mine = true; const seen = s.was[s.was.length - 2] ?? s.was[0]; if (seen && s.was[s.was.length - 1][2] < x.bid) s.esc = seen; keep(s.was, [x.q(x.bid).length, x.far, x.bid], 4);
          return new Host('job', { id: s.id, side: s.buy ? 'buy' : 'sell', lots: Math.max(0, s.k - x.done), beats: s.left, near: abs(x.bid), near_lots: x.q(x.bid).length, far: abs(x.ask), far_lots: x.far, waiting: m ? abs(m.p) : null, ahead: m ? m.ahead : null }) }
        },
        send: (_v, [p, l, k = 'limit']) => {
          const s = open('send'), price = int(p, 'the price', 0), lots = int(l, 'the lots', 1), x: Street = s.s; if (typeof k !== 'string' || !['now', 'wait', 'limit'].includes(k)) raise('ValueError', `kind must be 'now', 'wait' or 'limit', not ${_v.repr(k ?? null).slice(0, 20)}`);
          if (lots > s.k - x.done) raise('ValueError', `this errand needs ${s.k - x.done} more lots, not ${lots}. Look at job.lots`); const q = rel(price); if (Math.abs(q - x.bid) > 40) raise('ValueError', `${price} is far away from the market. The prices are ${abs(x.bid)} and ${abs(x.ask)} now`); if (s.q.length > 20) raise('RuntimeError', 'that is a lot of orders for one beat. Send at most 20'); r.spend(2); s.q.push([k, q, lots]); return null;
        },
        pull: () => { const s = open('pull'); r.spend(2); s.q.push(['pull']); return null },
        _after: () => {
          const s = w(), x: Street = s.s; s.mine = false; r.spend(1); if (x.done < s.k) x.half();
          for (const [k, p, n] of s.q) { if (x.done >= s.k) break; if (k === 'pull') { if (x.mine().length) s.back++; x.pull(); continue } const free = s.k - x.done - x.mine().reduce((a, m) => a + m.n, 0); if (free <= 0) continue; if (x.send(p, Math.min(n, free), k) < 0) s.refused++ }
          s.left--; if (x.done >= s.k || s.left <= 0) finish(); return null;
        },
      };
      function finish() {
          const s = w(), x: Street = s.s, got = x.done, miss = s.k - got; if (miss) x.fill(x.ask + 2, miss, false); for (const f of x.fills) if (f.maker) s.maker += f.n; else s.taker += f.n;
          const save = s.k * (s.first * TICK + TAKER) - x.paid; s.saved += save; s.lots += s.k; keep(s.done, miss ? -99 : Math.round(save / s.k), 18); s.old = s.s; s.s = null;
          if (miss) { r.lost++; r.blame(`errand ${s.id} still missed ${miss} lot${miss === 1 ? '' : 's'} when its time was over`); r.emit('lost', { road: s.id % 40 }) } else { if (save <= -10 * s.k) r.blame(`in errand ${s.id} each lot cost ${Math.round(-save / s.k)} coins more than the clerk paid. The price had run away`); r.good++; r.emit('send', { road: s.id % 40, late: save < 0 }) }
      }
    },
    judge: r => { const s = r.world, a = s.saved / Math.max(1, s.lots); return a < s.want ? `you saved ${a.toFixed(1)} coins for each lot. Viggo wants ${s.want}` : '' },
    score: r => Math.round(r.world.lots * 20 - r.world.saved), unit: 'coins short of a perfect clerk',
    view: r => {
      const s = r.world, x: Street | null = s.s ?? s.old; if (!x) return [{ kind: 'cells', label: 'No errand yet', v: [] }]; const abs = (p: number) => s.base + (s.buy ? p : -p), m = x.mine()[0], p = m ? m.p : x.bid, q = (x.near.get(p) ?? []).slice(0, 80), away = m && m.p < x.bid, a = s.saved / Math.max(1, s.lots);
      return [
        { kind: 'grid', label: m ? away ? `The line at ${abs(p)}. Red: your lots, still there, but the price has moved away from you` : `The line at ${abs(p)}, front first. Bright: your lots, ${m.ahead} in front of them` : `The line at ${abs(p)}, front first. You are not in it. Lines you left tonight: ${s.back}`, w: 20, v: q.map(b => b ? away ? 3 : 2 : 1) },
        { kind: 'bars', label: `Lots at both prices now, and 2 beats before the price last ran away. To ${s.buy ? 'buy' : 'sell'}: ${s.k - x.done}, beats left: ${s.left}`, v: [x.q(x.bid).length, Math.max(0, x.far), ...(s.esc ? [s.esc[0], s.esc[1]] : [])], names: [`near ${abs(x.bid)}`, `far ${abs(x.ask)}`, ...(s.esc ? ['near, before', 'far, before'] : [])], max: 100, mark: [0], bad: x.far < 8 ? [1] : [] },
        { kind: 'cells', label: `Coins saved a lot in the last errands. Average ${a.toFixed(1)}, wanted ${s.want}. Waited ${s.maker}, taken ${s.taker}`, v: s.done.map((v: number) => v === -99 ? 'open' : v), bad: s.done.flatMap((v: number, i: number) => v < 0 ? [i] : []) },
      ];
    },
    hints: ['Look at the lowest panel. Most errands save a good sum, and then one red number eats three of them. Watch what the price did in those errands, and where your lots were standing.',
      'Your place in line is worth something. Every time you leave it, you start again behind everybody. So when is it right to stay, and what must be true before you give it up?',
      'A price moves when a queue runs empty. Look at the two bars in the last beats before a move. If the far queue is nearly empty and yours is long, what will the far price be in a moment? You have half a beat to be faster than that. And in the other case, when your own queue melts, who is in a hurry?',
      '# def turn(job):\n#     nearly over            -> pull, take the rest, a tick or two worse if it must be\n#     the far queue is small,\n#     compared with the near -> the price is about to leave: ...\n#     not in line            -> stand in line, but never by accident as a taker\n#     in line at an old price-> ...\n#     otherwise              -> do nothing. Doing nothing keeps your place'],
    card: { name: 'Queue position, order types, maker and taker', plain: 'A waiting order earns the spread and a small fee, but only if it gets to the front before the price leaves. Keep your place while the queues are balanced, and cross the spread when the far side is about to run out.', work: 'At work the kinds are called limit, post-only (\'wait\') and immediate-or-cancel or IOC (\'now\'). Tonight \'limit\' did almost as well as \'wait\', because the price seldom moved onto your order in half a beat. A firm that lives from the maker fee sends post-only, and does not leave it to luck. Many exchanges pay makers a rebate and charge takers a fee. In American shares the cap for the taker fee was 0.30 cents a share for many years, with a tick of one cent, so 3 to 10 comes from real life. The comparison of the two queues is called order book imbalance, and it is one of the best known signals for the next tick. The simulation leaves out hidden orders, exchanges that share a trade out by size, other fast traders who read the same signal, and what your own order tells them.', practise: 'Add queue position to your matching engine from the first night: ahead(id) in less than linear time. A Fenwick tree over arrival numbers does it (LeetCode 307 has the tree)', say: 'You are number 40 of 60 at the best bid. Your model says that the fair price went up by a third of a tick. Do you cancel, stay, or cross? What does it depend on?', twist: 'A waiting order that is filled at the moment when its queue runs empty was filled because the price is falling. So which places in the line are worth more than the rebate says?' },
    found: ['Viggo puts your numbers next to his own from long ago and compares them line by line. "You wait well," he says. He gives this compliment perhaps once a year.', 'On the back wall hang the chalk marks of an older game: who stood where, and for how long. The first place at every price has the same two letters, V. S. "I was younger," says Viggo, "and I lived next door."'],
  },
];
