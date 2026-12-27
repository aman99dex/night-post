import { Cls, Fn, PyErr, raise, Tuple, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { gap, Host, int, method, NAMES, num, py, shuffle } from '../kit.ts';

// ---- shared: the shop calls the player's class, one job at a time ----
type Job = { at: number; k: string; x?: Val; y?: Val };
type Api = Record<string, (vm: VM, a: Val[]) => Val>;
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const between = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
/** The player's class, or a clear word about what is missing. */
const madeBy = (vm: VM, name: string): Val => { const c = vm.g.get(name); return c instanceof Cls || c instanceof Fn ? c : raise('NameError', c === undefined ? `the shop asked for a class called ${name}, but your file has none` : `${name} has to be a class. In your file it is ${typeName(c)}`) };
const said = (vm: VM, e: Val): string => { try { return `${e.c.name}: ${vm.str(e)}`.slice(0, 160) } catch (x) { if (x instanceof PyErr) return e.c.name; throw x } };
const until = (r: Run, vm: VM, at: number) => { if (at > vm.now) { r.waited += at - vm.now; vm.sleep(at - vm.now) } };
/** What the driver of every night here uses to find out who is at the door. */
const counter: Api = { _class: (vm, [n]) => madeBy(vm, n) };
const desk = (r: Run): Api => ({ ...counter, _kind: () => r.world.job.k, _x: () => r.world.job.x ?? null, _y: () => r.world.job.y ?? null });

// ---- many-shapes: price rules are little trees. Four kinds are the player's own classes, the rest are brought by strangers ----
type Rule = { k: 'flat' | 'hourly' | 'most' | 'cheaper' | 'wheels' | 'weigh' | 'double' | 'friend'; n: number; who?: string; in: Rule[] };
type Cart = { h: Host; rule: Rule | null; bay: number; over: boolean; hours: number };
const LOADS = ['hay', 'oil', 'glass', 'stone', 'apples'], NEAR = ['forge', 'stable', 'gate', 'well'], OWNERS = ['farmer', 'doctor', 'carter', 'brewer'];
const owed = (p: Rule, c: Host, h: number): number => p.k === 'flat' ? p.n : p.k === 'hourly' ? p.n * h : p.k === 'most' ? Math.min(p.n, owed(p.in[0], c, h)) : p.k === 'cheaper' ? Math.min(owed(p.in[0], c, h), owed(p.in[1], c, h)) : p.k === 'wheels' ? p.n * c.at.wheels : p.k === 'weigh' ? p.n * c.at.size * h : p.k === 'double' ? 2 * owed(p.in[0], c, h) : c.at.owner === p.who ? 0 : owed(p.in[0], c, h);
const inWords = (p: Rule): string => p.k === 'flat' ? `Flat ${p.n}` : p.k === 'hourly' ? `Hourly ${p.n}` : p.k === 'most' ? `AtMost ${p.n}` : p.k === 'cheaper' ? 'Cheaper of' : p.k === 'wheels' ? `${p.n} a wheel` : p.k === 'weigh' ? `${p.n} a size an hour` : p.k === 'double' ? 'market day, double' : `${p.who} goes free`;
const full = (p: Rule): string => inWords(p) + (p.in.length ? ` (${p.in.map(full).join(', ')})` : '');
const OWN: Record<string, string> = { flat: 'Flat', hourly: 'Hourly', most: 'AtMost', cheaper: 'Cheaper' };
/** Hands over the real thing: the player's own classes, with strangers' rules around and inside them. */
const build = (r: Run, vm: VM, p: Rule): Val => {
  const inner = p.in.map(q => build(r, vm, q)); if (OWN[p.k]) return vm.call(madeBy(vm, OWN[p.k]), p.k === 'cheaper' ? inner : [...inner, p.n]);
  return new Host('rule', { name: inWords(p), fee: method('fee(cart, hours)', (vm, [c, h]) => {
    if (!(c instanceof Host) || c.kind !== 'cart') raise('TypeError', `fee() needs the cart first, not ${typeName(c)}`); int(h, 'hours', 0); r.spend(1);
    if (p.k === 'wheels') return p.n * c.at.wheels; if (p.k === 'weigh') return p.n * c.at.size * h; if (p.k === 'friend' && c.at.owner === p.who) return 0;
    const v = vm.call(vm.attr(inner[0], 'fee'), [c, h]); num(v, `what ${OWN[p.in[0].k] ?? 'the rule inside'}.fee() returns`); return p.k === 'double' ? vm.bin('*', v, 2) : v;
  }) });
};
const leaf = (r: Run, strange: boolean): Rule => { const u = r.rnd(); return strange && u < .25 ? { k: 'wheels', n: between(r, 1, 4), in: [] } : strange && u < .45 ? { k: 'weigh', n: between(r, 1, 2), in: [] } : u < .65 ? { k: 'flat', n: between(r, 6, 24), in: [] } : { k: 'hourly', n: between(r, 2, 6), in: [] } };
const tree = (r: Run, deep: number, strange: boolean): Rule => {
  if (!deep) return leaf(r, strange); const u = r.rnd(), go = () => tree(r, deep - 1, strange);
  if (strange && u < .3) return { k: 'double', n: 2, in: [go()] }; if (strange && u < .5) return { k: 'friend', n: 0, who: pick(r, OWNERS), in: [go()] };
  return u < .75 ? { k: 'most', n: between(r, 7, 26), in: [go()] } : { k: 'cheaper', n: 0, in: [go(), tree(r, 0, strange)] };
};
type Sign = { name: string; ok: (c: Host, b: Host) => boolean; h?: Host };
const sign = (r: Run, bays: number): Sign => {
  const u = r.rnd(), load = pick(r, LOADS), near = pick(r, NEAR), own = pick(r, OWNERS), a = between(r, 0, Math.floor(bays * .8)), b = a + Math.ceil(bays * .15);
  return u < .35 ? { name: `no ${load} near the ${near}`, ok: (c, y) => c.at.load !== load || y.at.near !== near } : u < .55 ? { name: `${load} needs a roof`, ok: (c, y) => c.at.load !== load || y.at.roof } : u < .75 ? { name: `the ${own} will not stand by the ${near}`, ok: (c, y) => c.at.owner !== own || y.at.near !== near } : { name: `bays ${a} to ${b} are under water`, ok: (_c, y) => y.at.number < a || y.at.number > b };
};

// ---- step-back: pictures of tiles. u and v run from 0 to 1 across the wall and down it ----
type Art = (u: number, v: number) => string;
const COLOURS = ['blue', 'white', 'gold', 'black'], SHOWN: Record<string, 1 | 2 | 4 | 5> = { white: 1, gold: 2, blue: 4, black: 5 };
const round = (u: number, v: number, x: number, y: number, a: number, b: number) => ((u - x) / a) ** 2 + ((v - y) / b) ** 2 <= 1;
const flame = (u: number, v: number, x: number) => v > .12 && v < .44 && Math.abs(u - x) < .075 * Math.sin(Math.min(1, ((v - .1) / .36) ** 1.7) * Math.PI) ** .8;
const ART: Record<string, Art> = {
  moon: (u, v) => round(u, v, .3, .3, .15, .2) ? 'gold' : v > .8 ? 'black' : 'blue',
  lamp: (u, v) => flame(u, v, .3) || flame(u, v, .7) ? 'gold' : round(u, v, .5, .62, .2, .12) || (v > .7 && v < .86 && Math.abs(u - .5) < .03 + (v - .7) * .9) || (v > .45 && v < .62 && Math.abs(Math.abs(u - .5) - .2) < .03 + (v - .45) * .1) ? 'white' : v > .86 ? 'black' : 'blue',
  ship: (u, v) => round(u, v, .84, .18, .09, .11) ? 'gold' : v > .7 ? 'blue' : v > .56 && Math.abs(u - .46) < .34 - (v - .56) * .8 ? 'white' : v <= .56 && Math.abs(u - .44) < .015 && v > .06 ? 'gold' : v > .1 && v < .5 && u > .47 && u - .47 < (v - .08) * .8 ? 'white' : v > .18 && v < .5 && u < .41 && .41 - u < (v - .16) * .7 ? 'white' : 'black',
};
type Tile = { at: number; k: string; x?: Val; y?: Val; p?: number; q?: number; c?: string; want?: any; ask?: boolean; tag?: string };

// ---- who-listens ----
type Person = { h: Host; name: string; took: number; turn: number; then: number; angry: boolean; since: number; missed: Set<number>; owes: Map<number, number> };

// ---- the-right-door: the rules as they should be, played beside the player's machine ----
type Room = 'waiting' | 'counting' | 'turning' | 'last one' | 'door open' | 'broken';
const ROOMS: Room[] = ['waiting', 'counting', 'turning', 'last one', 'door open', 'broken'];
const PLACE = [[.12, .5], [.38, .2], [.68, .2], [.9, .5], [.5, .85], [.68, .55]];
const DOORS: [number, number][] = [[0, 1], [1, 0], [1, 2], [2, 0], [2, 3], [3, 2], [2, 5], [3, 5], [5, 0], [0, 4], [1, 4], [3, 4], [4, 0]];
const REST = 400, GRACE = 200;
type Body = { n: number; h: Host; prices: Map<string, number>; room: Room; held: number; back: number; safe: number; price: number; last: number; tray: number; gave: number; kept: number; motor: boolean; slot: any; ran: any; life: number; fresh: boolean; bad: boolean; visit: number };
const obey = (m: Body, k: string, x: any, now: number) => {
  const turning = m.room === 'turning' || m.room === 'last one', refund = () => { m.back += m.held; m.held = 0 };
  if (k === 'coin') { if (m.room === 'waiting' || m.room === 'counting') { m.held += x; m.last = now; m.room = 'counting' } else m.back += x }
  else if (k === 'press') { const p = m.prices.get(x)!; if (m.room === 'counting' && m.held >= p) { m.price = p; m.slot = x; m.room = 'turning' } }
  else if (k === 'cancel') { if (m.room === 'counting') { refund(); m.room = 'waiting' } }
  else if (k === 'dropped') { if (turning) { m.safe += m.price; m.held -= m.price; refund(); m.room = m.room === 'last one' ? 'door open' : 'waiting' } }
  else if (k === 'stuck') { if (turning) { refund(); m.room = 'broken' } }
  else if (k === 'mended') { if (m.room === 'broken') m.room = 'waiting' }
  else if (k === 'door') { if (m.room === 'turning') m.room = 'last one'; else if (m.room === 'waiting' || m.room === 'counting') { refund(); m.room = 'door open' } }
  else if (k === 'shut') { if (m.room === 'last one') m.room = 'turning'; else if (m.room === 'door open') m.room = 'waiting' }
};
const forget = (m: Body, now: number) => { if (m.room === 'counting' && now >= m.last + REST) { m.back += m.held; m.held = 0; m.room = 'waiting' } };
const TOLD: Record<string, string> = { coin: 'a coin', press: 'a button', cancel: 'the cancel button', dropped: '"dropped"', stuck: '"stuck"', mended: '"mended"', door: 'the back door opening', shut: 'the back door closing', alarm: 'an alarm', away: 'the customer walked away' };
const coins = (n: number) => `${n} coin${n === 1 ? '' : 's'}`;
/** One visit: [ticks since the last thing, what, value]. Written so that nothing happens close to the moment a forgotten coin is due back. */
const visit = (r: Run, w: number, m: Body): [number, string, any][] => {
  const v: [number, string, any][] = [], quick = () => between(r, 25, 60), slot = pick(r, ['a', 'b', 'c']), price = m.prices.get(slot)!;
  const pay = (sum: number, slow = false) => { while (sum > 0) { const c = Math.min(sum, pick(r, [1, 2, 5])); v.push([slow ? between(r, 170, 260) : quick(), 'coin', c]); sum -= c } };
  const enough = () => price + (r.rnd() < .5 ? between(r, 1, 4) : 0), press = () => v.push([quick(), 'press', slot]), mash = (n: number) => { for (let i = 0; i < n; i++) v.push(pick(r, [[between(r, 8, 20), 'coin', pick(r, [1, 2, 5])], [between(r, 8, 20), 'press', pick(r, ['a', 'b', 'c'])], [between(r, 8, 20), 'cancel', null]] as [number, string, any][])) };
  const fell = () => v.push([between(r, 60, 110), 'dropped', null]), after = () => { v.push([quick(), 'coin', 2]); v.push([quick(), 'cancel', null]) };
  const kind = w === 0 ? pick(r, ['buy', 'buy', 'mind', 'early']) : w === 1 ? pick(r, ['buy', 'buy', 'mind', 'early', 'away', 'slow', 'mash', 'stuck', 'door']) : pick(r, ['buy', 'early', 'away', 'slow', 'slow', 'mash', 'mash', 'stuck', 'stuck', 'door', 'late door', 'late door', 'peek', 'echo', 'echo']);
  if (kind === 'mind') { pay(between(r, 1, price + 3)); v.push([quick(), 'cancel', null]) }
  else if (kind === 'early') { pay(price - 1); press(); pay(1); press(); fell() }
  else if (kind === 'away') { pay(between(r, 1, price + 2)); v.push([REST + GRACE, 'away', null]) }
  else if (kind === 'door') { if (r.rnd() < .7) pay(between(r, 1, price + 2)); v.push([quick(), 'door', null]); mash(w); v.push([between(r, 60, 200), 'shut', null]); after() }
  else {
    pay(enough(), kind === 'slow'); press();
    if (kind === 'mash') { mash(between(r, 1, 3)); fell() }
    else if (kind === 'stuck') { if (w) mash(1); v.push([between(r, 60, 110), 'stuck', null]); if (r.rnd() < .5) v.push([quick(), 'dropped', null]); mash(w); if (w === 2 && r.rnd() < .4) v.push([quick(), 'door', null], [quick(), 'shut', null], [quick(), 'coin', 1]); v.push([between(r, 60, 200), 'mended', null]); after() }
    else if (kind === 'late door') { v.push([between(r, 15, 40), 'door', null]); if (r.rnd() < .5) mash(1); if (r.rnd() < .25) { v.push([between(r, 40, 80), 'stuck', null], [quick(), 'shut', null], [quick(), 'coin', 1], [quick(), 'mended', null]) } else { fell(); v.push([quick(), 'coin', pick(r, [1, 2])], [between(r, 60, 200), 'shut', null]) } after() }
    else if (kind === 'peek') { v.push([between(r, 15, 30), 'door', null], [between(r, 15, 30), 'shut', null]); fell(); after() }
    else if (kind === 'echo') { fell(); v.push([quick(), 'coin', 5], [between(r, 8, 20), 'dropped', null], [quick(), 'coin', 5], [quick(), 'press', slot]); fell() }
    else fell();
  }
  return v;
};

export const lldA: Night[] = [
  {
    id: 'many-shapes', place: 'yard', words: ['Served', 'Left angry', 'Still to come'],
    title: 'Many shapes', job: 'Run a cart yard whose owner keeps changing the rules', need: [1, .97, .97], sizes: ['12 carts, one price', '90 carts, prices change', '450 carts, strangers bring rules'], par: 16795,
    brief: [
      'Bram Oakes makes tools for people who change their minds. His first customer owns a cart yard. Carts come in, stand in a bay, and pay when they leave. Write the class Yard, and one small class for each price rule: Flat, Hourly, AtMost and Cheaper.',
      'The owner has told Bram everything she will want. "Some days I change the price. A cart that is already standing pays by the rule it came in under. Some rules go around other rules: at most 20 coins, whatever the rule inside says. And in the rush my customers bring rules of their own, which you have never seen. You can ask any price rule for rule.fee(cart, hours), and theirs will ask yours the same way."',
      'She also hangs up signs about where carts may stand, and takes them down again. A cart needs a free bay at least as big as itself, where every sign that is up says yes. If there is such a bay, use one. If not, send the cart away with None.',
    ],
    calls: [
      ['Yard(bays)', 'you write this', 'bays is a list. Each bay has .number, .size, .roof (True or False) and .near'],
      ['yard.arrive(cart)', 'you write this', 'Return the number of a bay, or None. A cart has .number, .size, .wheels, .load and .owner'],
      ['yard.leave(cart, hours)', 'you write this', 'Return the coins to pay. The bay is free again'],
      ['yard.charge_by(rule)', 'you write this', 'From now on, new carts come in under this price rule'],
      ['yard.add_rule(sign), yard.drop_rule(sign)', 'you write this', 'A sign goes up or comes down. Carts that are already standing may stay'],
      ['Flat(coins), Hourly(coins)', 'you write this', 'One price for the whole stay, or a price for each hour'],
      ['AtMost(rule, coins), Cheaper(rule, other)', 'you write this', 'Rules around rules. The rules inside can be of any kind'],
      ['sign.allows(cart, bay)', 'part of every sign, 1 tick', 'True if this cart may stand in this bay. sign.name is what is painted on it'],
      ['rule.fee(cart, hours)', 'part of every price rule', 'The coins to pay. Strangers\' rules have it. Do yours?'],
    ],
    start: `# The four prices the owner uses today.
class Flat:
    def __init__(self, coins):
        self.coins = coins

class Hourly:
    def __init__(self, coins):
        self.coins = coins

class AtMost:
    def __init__(self, rule, coins):
        self.rule = rule
        self.coins = coins

class Cheaper:
    def __init__(self, rule, other):
        self.rule = rule
        self.other = other

class Yard:
    def __init__(self, bays):
        self.bays = bays
        self.stands = {}        # bay number -> cart
        self.rule = None

    def charge_by(self, rule):
        self.rule = rule

    def add_rule(self, sign):
        pass                    # no signs yet

    def drop_rule(self, sign):
        pass

    def arrive(self, cart):
        for bay in self.bays:
            if bay.size >= cart.size and bay.number not in self.stands:
                self.stands[bay.number] = cart
                return bay.number
        return None

    def leave(self, cart, hours):
        for number in list(self.stands):
            if self.stands[number] is cart:
                del self.stands[number]
        rule = self.rule
        if isinstance(rule, Flat):
            return rule.coins
        elif isinstance(rule, Hourly):
            return rule.coins * hours
        elif isinstance(rule, AtMost):      # she only ever caps the hourly price
            return min(rule.coins, rule.rule.coins * hours)
        elif isinstance(rule, Cheaper):
            return min(rule.rule.coins, rule.other.coins * hours)
`,
    driver: `_yard = _class('Yard')(_bays())
while _next():
    try:
        if _kind() == 'come': _parked(_yard.arrive(_x()))
        elif _kind() == 'go': _paid(_yard.leave(_x(), _y()))
        elif _kind() == 'price': _yard.charge_by(_price())
        elif _kind() == 'up': _yard.add_rule(_x())
        else: _yard.drop_rule(_x())
    except Exception as _e:
        _oops(_e)
`,
    setup(r, w) {
      const n = [12, 90, 450][w], size = [8, 24, 60][w], hour = 800, mean = [1280, 208, 88][w];
      const bays = Array.from({ length: size }, (_, i) => new Host('bay', { number: i, size: 1 + (i * 7 % 3), roof: r.rnd() < .45, near: pick(r, NEAR) }));
      const jobs: Job[] = [], all = new Map<Host, Cart>(), rule = (): Rule => w === 0 ? { k: 'hourly', n: between(r, 2, 6), in: [] } : r.rnd() < .15 ? leaf(r, w === 2) : tree(r, w === 1 ? between(r, 1, 2) : between(r, 1, 3), w === 2);
      const up: Sign[] = []; let t = 0; jobs.push({ at: 0, k: 'price', x: rule() });
      for (let i = 0; i < n; i++) {
        t += 1 + gap(r, mean); const hours = between(r, 1, 9), h = new Host('cart', { number: i + 1, size: 1 + Math.floor(r.rnd() * 3), wheels: pick(r, [2, 4, 4, 6]), load: pick(r, LOADS), owner: pick(r, OWNERS) });
        all.set(h, { h, rule: null, bay: -1, over: false, hours }); jobs.push({ at: t, k: 'come', x: h }, { at: t + hours * hour, k: 'go', x: h, y: hours });
        if (w && i % [0, 14, 13][w] === 7) jobs.push({ at: t, k: 'price', x: rule() });
        if (w && i % [0, 15, 9][w] === 4) { if (up.length >= [0, 2, 5][w] || (up.length > 1 && r.rnd() < .4)) jobs.push({ at: t, k: 'down', x: up.splice(Math.floor(r.rnd() * up.length), 1)[0] }); else { const s = sign(r, size); s.h = new Host('sign', { name: s.name, allows: method('allows(cart, bay)', (_vm, [c, b]) => { if (!(c instanceof Host) || c.kind !== 'cart') raise('TypeError', `allows() needs the cart first, not ${typeName(c)}`); if (!(b instanceof Host) || b.kind !== 'bay') raise('TypeError', `allows() needs a bay second, not ${typeName(b)}`); r.spend(1); return s.ok(c, b) }) }); up.push(s); jobs.push({ at: t, k: 'up', x: s }) } }
      }
      jobs.forEach((j, i) => (j as any).i = i); jobs.sort((a, b) => a.at - b.at || (a as any).i - (b as any).i);
      r.total = n; r.dawn = t + 120000; r.world = { bays, jobs, i: 0, job: null, all, stands: new Map<number, Cart>(), rule: null as Rule | null, up: [] as Sign[], hand: null, bills: [] as string[], badBill: [] as boolean[], badBay: new Set<number>(), last: -1, cart: null };
    },
    api: r => {
      const w = () => r.world, now = (): Cart => w().all.get(w().job.x), road = (c: Cart) => c.h.at.number % 40;
      const bad = (c: Cart, why: string) => { if (c.over) return; c.over = true; r.lost++; r.blame(why); r.emit('lost', { road: road(c) }) }, well = (c: Cart) => { if (c.over) return; c.over = true; r.good++; r.emit('send', { road: road(c), late: false }) };
      const free = (c: Cart) => w().bays.filter((b: Host) => b.at.size >= c.h.at.size && !w().stands.has(b.at.number) && w().up.every((s: Sign) => s.ok(c.h, b))), go = (c: Cart) => { if (c.bay >= 0) { w().stands.delete(c.bay); w().badBay.delete(c.bay) } };
      return {
        ...desk(r), _bays: () => py(w().bays), _x: () => w().job.x.h ?? w().job.x,
        _next: vm => { const s = w(); for (; ;) { if (s.i >= s.jobs.length) return false; const j: Job = s.job = s.jobs[s.i++]; if (j.k === 'go' && s.all.get(j.x).bay < 0) continue; until(r, vm, j.at); if (j.k === 'price') s.rule = j.x; if (j.k === 'up') s.up.push(j.x); if (j.k === 'down') s.up.splice(s.up.indexOf(j.x), 1); return true } },
        _price: vm => build(r, vm, w().job.x),
        _parked: (vm, [x]) => {
          r.spend(4); const c = now(), s = w(), could = free(c), n = c.h.at.number; c.rule = s.rule; s.cart = c.h;
          if (x === null) { if (could.length) bad(c, `cart ${n} was sent away, but bay ${could[0].at.number} was free for it`); else well(c); return null }
          if (typeof x !== 'number' || !s.bays[x]) { bad(c, `arrive() must return the number of a bay or None, not ${vm.repr(x).slice(0, 40)}`); return null }
          if (s.stands.has(x)) { bad(c, `cart ${n} was sent to bay ${x}, where another cart is standing`); return null }
          const b = s.bays[x] as Host, no = s.up.find((q: Sign) => !q.ok(c.h, b)); c.bay = x; s.stands.set(x, c); s.last = x;
          if (b.at.size < c.h.at.size) { s.badBay.add(x); bad(c, `cart ${n} has size ${c.h.at.size}, but bay ${x} has size ${b.at.size}`) } else if (no) { s.badBay.add(x); bad(c, `cart ${n} (${c.h.at.owner}, ${c.h.at.load}) stands in bay ${x}, but the sign says: ${no.name}`) } return null;
        },
        _paid: (vm, [x]) => {
          r.spend(4); const c = now(), s = w(), want = owed(c.rule!, c.h, c.hours), v = typeof x === 'number' ? x : x?.f, ok = typeof v === 'number' && Math.abs(v - want) < 1e-6; go(c);
          s.bills.push(ok ? String(want) : `${typeof v === 'number' ? +v.toFixed(2) : vm.repr(x).slice(0, 8)}, not ${want}`); s.badBill.push(!ok); if (s.bills.length > 12) { s.bills.shift(); s.badBill.shift() }
          if (ok) well(c); else bad(c, x === null ? `leave() returned None for cart ${c.h.at.number}. It must return the coins to pay` : `cart ${c.h.at.number} was asked for ${vm.repr(x).slice(0, 20)} coins. It came in under ${full(c.rule!)}, so for ${c.hours} hour${c.hours === 1 ? '' : 's'} it owes ${want}`); return null;
        },
        _oops: (vm, [e]) => { r.spend(4); const s = w(), k = s.job.k, f = { come: 'arrive', go: 'leave', price: 'charge_by', up: 'add_rule', down: 'drop_rule' }[k as 'come'], why = `${f}() stopped with ${said(vm, e)}`; if (k === 'come' || k === 'go') { const c = now(); c.rule = s.rule; if (k === 'go') { go(c); s.bills.push('error'); s.badBill.push(true); if (s.bills.length > 12) { s.bills.shift(); s.badBill.shift() } } bad(c, why) } else r.blame(why); return null },
      };
    },
    view: r => {
      const s = r.world, c: Host | null = s.cart, badAt = s.badBill.map((b: boolean, i: number) => b ? i : -1).filter((i: number) => i >= 0);
      return [
        { kind: 'grid', label: 'The yard. Dark bays: a sign says no to the last cart', w: s.bays.length > 30 ? 12 : 8, v: s.bays.map((b: Host) => s.badBay.has(b.at.number) ? 3 : b.at.number === s.last && s.stands.has(s.last) ? 2 : s.stands.has(b.at.number) ? 1 : c && !s.up.every((q: Sign) => q.ok(c, b)) ? 5 : 0) },
        { kind: 'cells', label: `Signs that are up. New carts pay: ${s.rule ? full(s.rule) : 'nothing yet'}`, v: s.up.length ? s.up.map((q: Sign) => q.name) : ['no signs'], mark: c ? s.up.map((q: Sign, i: number) => s.bays.every((b: Host) => q.ok(c, b)) ? -1 : i).filter((i: number) => i >= 0) : [] },
        { kind: 'cells', label: 'The last bills', v: s.bills.slice(), bad: badAt },
      ];
    },
    hints: [
      'Look at the first wrong bill. Was the rule new, was it inside another rule, or did it change while the cart was standing there?',
      'leave() has to know every kind of rule there is. Who else could know how a rule works out its price?',
      'Let every price rule answer the same question, fee(cart, hours). Then AtMost only has to ask the rule inside it, whatever that is. And if the rule belongs to the cart and not to the yard, a new price cannot touch an old cart. The signs are the same idea again: keep them in a list and ask each one.',
      'class Hourly:\n    def __init__(self, coins):\n        self.coins = coins\n    def fee(self, cart, hours):\n        return self.coins * hours\n\nclass AtMost:\n    def fee(self, cart, hours):\n        return min(self.coins, ...)      # ask the rule inside\n\n# in Yard.arrive: remember (bay number, self.rule) for this cart\n# a bay is fine if all(sign.allows(cart, bay) for sign in self.signs)',
    ],
    card: {
      name: 'Strategy objects, and "open for extension, closed for change"', plain: 'Give every rule the same small question to answer. New rules are then new objects, and the code that uses them never has to change. A rule around one other rule (AtMost) is called a decorator. Python\'s @ sign does the same thing to functions. A rule made of several (Cheaper) is a composite.',
      work: 'Pricing and discounts, payment providers, shipping rules, login methods, plug-ins. Keeping the rule with the order is why your old phone contract keeps its old price: real systems store the price rule, or a version of it, with each sale.',
      practise: 'The classic interview task "Design a parking lot": make the fee and the choice of bay two separate objects', say: 'When is a plain if better than a family of small classes?', twist: 'The yard restarts and all objects are gone. How do you write a rule inside a rule into a database, and get it back?',
    },
    found: ['The owner reads her own rules aloud, all nine of them, and laughs. Then she asks what it would cost to add a tenth. Bram says: "Nothing. That is the point."', 'Under the workbench there is a mended vice, better than new. Scratched into the iron is a small mark: a lamp with two flames. Bram says it was like that when he bought the shop.'],
  },
  {
    id: 'step-back', place: 'office', words: ['Right answers', 'Late or wrong', 'Still to come'],
    title: 'Step back', job: 'Build the memory of a tile wall that can take anything back', need: [1, .97, .97], sizes: ['48 places, 60 requests', '300 places, 600 requests', '1,200 places, 4,000 requests, and a whole ship'], par: 48337,
    brief: [
      'The second customer lays pictures of tiles, and she cannot decide. "Begin," she says, and lays a ship. She takes three steps back and looks at it. Then she says "commit", or she says "no, put it all back", and nobody remembers what was there before.',
      'Write the class Wall. It remembers which tile is where and how many tiles of each colour are up, so that the boy on the ladder can put every place right again. lay, lift and move change one place. begin() opens a block of work. undo() takes back everything since the newest open block began, and closes that block. commit() closes the newest block and keeps its changes.',
      'Blocks can be opened inside blocks. If an outer block is undone, everything inside it goes too, even what an inner block had committed. In the rush somebody else\'s old picture is already on the wall. She covers it with a ship that stays open for half the night, and then she steps back. Answers must come before their time is up.',
    ],
    calls: [
      ['Wall()', 'you write this', 'A bare wall. The tiles that are already up come in through lay() before the work begins'],
      ['wall.lay(place, colour)', 'you write this', 'A tile goes up. place is (column, row). A tile that was there is thrown away'], ['wall.look(place)', 'you write this', 'Return the colour of the tile at this place, or None if there is no tile'],
      ['wall.lift(place)', 'you write this', 'Takes the tile off. If there is none, nothing happens'], ['wall.move(place, to)', 'you write this', 'The tile goes from place to to. A tile that was at to is thrown away. If there is none at place, nothing happens'],
      ['wall.count(colour)', 'you write this', 'Return how many tiles of this colour are up. The colours are \'blue\', \'white\', \'gold\' and \'black\''], ['wall.begin()', 'you write this', 'Opens a block'], ['wall.commit(), wall.undo()', 'you write this', 'Close the newest block and keep or take back its changes. With no open block, nothing happens'],
    ],
    start: `# Before every block, keep a copy of the whole wall.
class Wall:
    def __init__(self):
        self.tiles = {}         # place -> colour
        self.copies = []

    def lay(self, place, colour):
        self.tiles[place] = colour

    def look(self, place):
        return self.tiles.get(place)

    def lift(self, place):
        self.tiles.pop(place, None)

    def move(self, place, to):
        if place in self.tiles and place != to:
            self.tiles[to] = self.tiles.pop(place)

    def count(self, colour):
        return sum(1 for tile in self.tiles.values() if tile == colour)

    def begin(self):
        self.copies.append(dict(self.tiles))

    def commit(self):
        if self.copies:
            self.copies.pop()

    def undo(self):
        if self.copies:
            self.tiles = self.copies.pop()
`,
    driver: `_wall = _class('Wall')()
while _next():
    try:
        if _kind() == 'lay': _wall.lay(_x(), _y())
        elif _kind() == 'look': _told(_wall.look(_x()))
        elif _kind() == 'lift': _wall.lift(_x())
        elif _kind() == 'move': _wall.move(_x(), _y())
        elif _kind() == 'count': _told(_wall.count(_x()))
        elif _kind() == 'begin': _wall.begin()
        elif _kind() == 'commit': _wall.commit()
        else: _wall.undo()
    except Exception as _e:
        _oops(_e)
`,
    setup(r, w) {
      const W = [8, 20, 40][w], H = [6, 15, 30][w], N = W * H, many = [60, 600, 4000][w], mean = [45, 22, 13][w], deep = [1, 3, 5][w], jobs: Tile[] = [], places = Array.from({ length: N }, (_, i) => new Tuple([i % W, Math.floor(i / W)]));
      const paint = (a: Art) => Array.from({ length: N }, (_, i) => a((i % W + .5) / W, (Math.floor(i / W) + .5) / H)), old = paint(ART[w === 2 ? 'lamp' : 'moon']), ship = paint(ART.ship);
      const up: (string | null)[] = new Array(N).fill(null), n = new Map<string, number>(COLOURS.map(c => [c, 0])), log: [number, string | null][] = [], marks: number[] = []; let t = 0, asks = 0, hot: number[] = [];
      const put = (i: number, c: string | null) => { const was = up[i]; if (was) n.set(was, n.get(was)! - 1); if (c) n.set(c, n.get(c)! + 1); up[i] = c }, set = (i: number, c: string | null) => { log.push([i, up[i]]); put(i, c); hot.push(i) };
      const add = (j: Partial<Tile> & { k: string }) => { t += gap(r, mean); if (j.ask) asks++; jobs.push({ at: t, ...j }) };
      const lay = (i: number, c: string) => { set(i, c); add({ k: 'lay', x: places[i], y: c, p: i, c }) }, look = (i: number) => add({ k: 'look', x: places[i], p: i, want: up[i], ask: true }), count = () => { const c = pick(r, COLOURS); add({ k: 'count', x: c, c, want: n.get(c)!, ask: true }) };
      const near = (i: number) => { const x = Math.min(W - 1, Math.max(0, i % W + between(r, -2, 2))), y = Math.min(H - 1, Math.max(0, Math.floor(i / W) + between(r, -1, 1))); return y * W + x };
      /** One change that is not in any picture. */
      const slip = (i: number) => { const a = near(i), u = r.rnd(); if (u < .5) lay(a, pick(r, COLOURS)); else if (u < .72) { if (up[a]) set(a, null); add({ k: 'lift', x: places[a], p: a }) } else { const b = near(i), c = up[a]; if (c && a !== b) { set(a, null); set(b, c) } add({ k: 'move', x: places[a], y: places[b], p: a, q: b }) } };
      const begin = (tag: string) => { marks.push(log.length); add({ k: 'begin', tag }) };
      const close = (keep: boolean) => { const a = marks.pop()!; if (!keep) while (log.length > a) { const [i, c] = log.pop()!; put(i, c) } add({ k: keep ? 'commit' : 'undo' }); if (!marks.length) log.length = 0 };
      /** She steps back: a look at some of the places that were just changed. */
      const back = (from: number, k: number) => { const was = hot.slice(from); for (let i = 0; i < k && was.length; i++) look(pick(r, was)); if (r.rnd() < .35) count() };
      /** Some tiles of a picture, as one block. If the block will be kept, everything wrong inside it is taken back first. */
      const stroke = (tiles: [number, string][], tag: string, keep: boolean, d = marks.length + 1) => {
        const from = hot.length; begin(tag); let rest = tiles; if (d < deep && rest.length > 5 && r.rnd() < .45) { const k = between(r, 2, rest.length - 2); stroke(rest.slice(0, k), 'a part of it', keep || r.rnd() < .6, d + 1); rest = rest.slice(k) }
        for (const [i, c] of rest) { if (r.rnd() < [.12, .12, .07][w]) { if (d < deep) { const f = hot.length; begin('a slip'); for (let k = between(r, 1, 4); k > 0; k--) slip(i); close(!keep && r.rnd() < .6); back(f, 1) } else if (!keep) slip(i) } lay(i, c); if (r.rnd() < [.12, .12, .08][w]) look(near(i)) }
        close(keep); back(from, 2);
      };
      const parts = (pic: string[], len: number) => { const out: [number, string][][] = []; for (let i = 0; i < N; i += len) out.push(Array.from({ length: Math.min(len, N - i) }, (_, j) => [i + j, pic[i + j]])); return out };
      for (const i of shuffle(Array.from({ length: N }, (_, i) => i), r.rnd)) if (r.rnd() > .04) { put(i, old[i]); jobs.push({ at: 0, k: 'lay', x: places[i], y: old[i], p: i, c: old[i] }) } t = N * 9; const from = jobs.length, done = () => jobs.length - from, tries = parts(ship, w ? 9 : 5);
      const work = (to: number) => { while (done() < to) { if (!marks.length && r.rnd() < .06) add({ k: pick(r, ['commit', 'undo']) }); const u = r.rnd(); if (u < .8) stroke(pick(r, tries), 'a try', w < 2 && r.rnd() < .5); else { const i = Math.floor(r.rnd() * N); if (w < 2) slip(i); else lay(i, old[i]) } } };
      if (w < 2) work(many); else {
        work(many * .02); let from = hot.length; begin('the ship'); const all = parts(ship, 16); for (let i = 0; done() < many * .5; i++) stroke(i < all.length ? all[i] : pick(r, all), 'a piece of the ship', i < all.length || r.rnd() < .4); close(false); t += 8000; back(from, 40);
        // After the ship she only adds to the old picture: a gold frame and some stars, in one block that is kept.
        const edge: [number, string][] = []; for (let i = 0; i < N; i++) { const x = i % W, y = Math.floor(i / W); if (!x || !y || x === W - 1 || y === H - 1) edge.push([i, 'gold']); else if (y < 12 && old[i] === 'blue' && r.rnd() < .05) edge.push([i, 'white']) }
        from = hot.length; begin('the frame'); for (let i = 0; done() < many * .92;) if (i < edge.length && r.rnd() < .3) { stroke(edge.slice(i, i + 10), 'a piece of the frame', true); i += 10 } else stroke(pick(r, all), 'a try', false); close(true); back(from, 40); work(many);
      }
      r.total = asks; r.dawn = t + 40000; r.world = { W, jobs, i: 0, job: null, from, wait: [900, 2500, 9000][w], line: [] as number[], q: 0, up: new Array(N).fill(null), notes: [] as [number, string | null][], blocks: [] as { tag: string; at: number }[], red: new Set<number>(), last: 'no block has been closed yet', off: '', dear: { k: '', n: 0, i: 0 }, t0: -1 };
    },
    api: r => {
      const w = () => r.world, bad = (why: string) => { r.lost++; r.blame(why); r.emit('lost', { road: w().i % 40 }) };
      /** The wall as it should be, for the board only. */
      const mirror = (j: Tile) => {
        const s = w(), set = (i: number, c: string | null) => { if (s.blocks.length) s.notes.push([i, s.up[i]]); s.up[i] = c; s.red.delete(i) }, b = s.blocks;
        if (j.k === 'lay') set(j.p!, j.c!); else if (j.k === 'lift') { if (s.up[j.p!]) set(j.p!, null) } else if (j.k === 'move') { const c = s.up[j.p!]; if (c && j.p !== j.q) { set(j.p!, null); set(j.q!, c) } }
        else if (j.k === 'begin') b.push({ tag: j.tag!, at: s.notes.length }); else if (b.length && (j.k === 'undo' || j.k === 'commit')) { const { tag, at } = b.pop(), k = s.notes.length - at; s.last = `${tag}: ${k} change${k === 1 ? '' : 's'} ${j.k === 'undo' ? 'taken back' : 'kept'}`; if (j.k === 'undo') while (s.notes.length > at) { const [i, c] = s.notes.pop(); s.up[i] = c } if (!b.length) s.notes = [] }
      };
      return {
        ...desk(r), _x: () => w().job.x ?? null,
        _next: vm => { const s = w(), n = vm.now - s.t0; if (s.i > s.from && (n >= s.dear.n || s.i - s.dear.i > 60)) s.dear = { k: s.job.k, n, i: s.i }; if (s.i >= s.jobs.length) return false; const j = s.job = s.jobs[s.i++]; mirror(j); until(r, vm, j.at); if (s.i > s.from) r.spend(2); s.t0 = vm.now; while (s.q < s.jobs.length && s.jobs[s.q].at <= vm.now) s.q++; if (s.i > s.from && s.i % 8 === 0) { s.line.push(s.q - s.i + 1); if (s.line.length > 60) s.line.shift() } return true },
        _told: (vm, [x]) => {
          const s = w(), j: Tile = s.job, ok = vm.eq(x, j.want), was = vm.repr(x).slice(0, 20), at = j.p === undefined ? '' : `(${j.p % s.W}, ${Math.floor(j.p / s.W)})`; if (at) { if (ok) s.red.delete(j.p); else s.red.add(j.p) } else s.off = ok ? '' : `count('${j.c}') said ${was}, not ${j.want}`;
          if (!ok) bad(at ? `look(${at}) said ${was}. ${j.want ? `The tile there is ${j.want}` : 'There is no tile there, so it should be None'}. Last block closed: ${s.last}` : `count('${j.c}') said ${was}, but ${j.want} ${j.c} tiles are up. Last block closed: ${s.last}`);
          else if (vm.now > j.at + s.wait) { r.late++; r.blame(`an answer came ${vm.now - j.at - s.wait} ticks late: ${s.q - s.i} requests are standing in line`); r.emit('send', { road: s.i % 40, late: true }) } else { r.good++; r.emit('send', { road: s.i % 40, late: false }) } return null;
        },
        _oops: (vm, [e]) => { r.spend(4); const j = w().job, why = `${j.k}() stopped with ${said(vm, e)}`; if (j.ask) bad(why); else r.blame(why); return null },
      };
    },
    view: r => {
      const s = r.world; let lo = s.q, hi = s.jobs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s.jobs[m].at <= r.vm.now) lo = m + 1; else hi = m }
      return [
        { kind: 'grid', label: `The wall as it should be. ${s.red.size ? `Red: your Wall remembers it wrong (${s.red.size})` : 'Every place she asked about was right'}${s.off ? `. ${s.off}` : ''}`, w: s.W, v: s.up.map((c: string | null, i: number) => s.red.has(i) ? 3 : c ? SHOWN[c] : 0) },
        { kind: 'cells', label: `Open blocks and their changes. Last closed: ${s.last}`, v: s.blocks.length ? s.blocks.map((b: any) => `${b.tag}: ${s.notes.length - b.at}`) : ['no open block'], mark: s.blocks.length ? [s.blocks.length - 1] : [] },
        { kind: 'line', label: `Requests standing in line${s.dear.n ? `. Dearest call lately: ${s.dear.k}(), ${s.dear.n} ticks` : ''}`, v: s.i > s.from ? [...s.line, lo - s.i + 1] : [0] },
      ];
    },
    hints: [
      'Look at the dearest call on the board, and at the numbers in the open blocks. How many places does a block change, and how many do you copy? And how many do you read to count one colour?',
      'To take back one tile, what is the least you must have written down before you laid it?',
      'Keep a notebook. Before every change, write down the place and what was there, or that nothing was. To undo, read the notebook backwards. Send every change through one small method, and that method can also keep a number for each colour. Then ask yourself: when an inner block is committed, who may still need its notes?',
      'def change(self, place, colour):      # every change goes through here\n    if self.marks:\n        self.notes.append((place, self.tiles.get(place)))\n    self.write(place, colour)\n\ndef write(self, place, colour):       # None means: no tile\n    ...                               # the wall and the number of each colour\n\ndef begin(self):\n    self.marks.append(len(self.notes))\n\ndef undo(self):\n    mark = self.marks.pop()\n    while len(self.notes) > mark:\n        ...                           # newest note first, with write()\n\n# commit() is shorter than you think',
    ],
    card: {
      name: 'Undo log, a cousin of the command pattern', plain: 'Write down how to take back each change before you make it. Undo then costs as much as the changes did, no matter how big the wall is. Keep the notes of an inner commit until the outermost block ends.',
      work: 'InnoDB (MySQL) rolls back a transaction from an undo log, and savepoints are blocks inside it. The command pattern is the same idea with objects: each step knows how to do and undo itself, as in text editors and drawing tools. The other good answer is a stack of small layers, one dict of changes for each block: undo throws the top layer away, commit pours it into the one below, and look() searches from the top.',
      practise: 'Interview classic: an in-memory database with SET, GET, DELETE, COUNT, BEGIN, COMMIT and ROLLBACK. Then LeetCode 1472 Design Browser History', say: 'Why must the notes be read backwards? Give the smallest example where forwards is wrong.', twist: 'Add redo(). What has to be in a note now, and what happens to the redo notes when somebody lays a new tile after an undo?',
    },
    found: ['She covers the whole wall with a ship, steps back, and has it all put away again. She looks at what was there before and says it was better. Then she gives it a gold frame.', 'The old picture under the ship is a lamp with two flames. The house has stood empty for years, she says. But the wall was clean when she came, and every loose tile had been set again.'],
  },
  {
    id: 'who-listens', place: 'network', words: ['Heard in time', 'Late or missed', 'Still to hear'], bad: r => r.world.wrong,
    title: 'Who listens', job: 'Ring a bell that everybody hears', need: [1, .95, .95], sizes: ['5 people, 8 pieces of news', '16 people, 24 pieces of news', '40 people, 61 pieces of news'], par: 393959,
    brief: [
      'The town wants a news bell. People ask to be told, and when the bell rings each of them must be told, once. Write the class Bell.',
      'Telling a person is person.hear(news), and it takes as long as that person takes. Most are quick. A few want to talk about it for a long time, and this can change during the night. Some shout back, which is a Python error. People also go home, or send a neighbour in their place, in the very middle of a ring. The others must still hear.',
      'Quick people must hear within NEWS_TIME ticks after the bell. Slow people can wait much longer. While nobody is ringing, the town calls bell.quiet() again and again until it returns False. Nobody may be told twice, or after they have left, or about news from before they came.',
    ],
    calls: [
      ['Bell()', 'you write this', 'A bell nobody listens to yet'], ['bell.join(person)', 'you write this', 'This person wants to hear the next news. Can be called while the bell is ringing'], ['bell.leave(person)', 'you write this', 'This person has gone. Can be called while the bell is ringing'],
      ['bell.ring(news)', 'you write this', 'Tell everybody who is listening at this moment'], ['bell.quiet()', 'you write this', 'Called while nobody is ringing. Do a little work and return True, or return False if there is nothing to do'],
      ['person.hear(news)', 'part of each person, 4 ticks or many more', 'Tells them. Raises an error if they shout back. They have heard it all the same. They also have .name'], ['now()', 'free', 'The time in ticks'], ['NEWS_TIME', 'free', 'How soon quick people must hear'],
    ],
    start: `# Tells everybody, one after the other.
class Bell:
    def __init__(self):
        self.people = []

    def join(self, person):
        self.people.append(person)

    def leave(self, person):
        self.people.remove(person)

    def ring(self, news):
        for person in self.people:
            person.hear(news)

    def quiet(self):
        return False
`,
    driver: `_bell = _class('Bell')()
_hang(_bell)
while _next():
    try:
        if _kind() == 'join': _bell.join(_x())
        elif _kind() == 'ring': _bell.ring(_x())
        else: _again(_bell.quiet())
    except Exception as _e:
        _oops(_e)
`,
    setup(r, w) {
      const N = [5, 16, 40][w], rings = [8, 24, 61][w], slow = [0, 1, 4][w], angry = [0, 1, 3][w], names = shuffle(NAMES.slice(), r.rnd); let made = 0;
      const person = (took: number, mad = false): Person => { const p: Person = { h: null as any, name: names[made++], took, turn: Infinity, then: took, angry: mad, since: 0, missed: new Set(), owes: new Map() }; return p };
      const start = shuffle([...Array.from({ length: slow }, () => person(between(r, 1000, 1400))), ...Array.from({ length: angry }, () => person(4, true)), ...Array.from({ length: N - slow - angry }, () => person(between(r, 4, 6)))], r.rnd) as Person[];
      // Two people become slow halfway, and one slow person becomes quick.
      if (w === 2) { const q = start.filter(p => p.took < 10 && !p.angry); q[3].turn = q[9].turn = Math.floor(rings * .4); q[3].then = 1100; q[9].then = 1300; const s = start.find(p => p.took > 10)!; s.turn = Math.floor(rings * .55); s.then = 5 }
      // Every ring some people go home or are sent home, and each is replaced, so the town always has N listeners.
      const roster = start.slice(), swaps: { by: Person; out: Person; in: Person }[][] = []; for (let k = 0; k < rings; k++) { const now: any[] = [], quick = shuffle(roster.filter(p => p.took < 10 && p.turn === Infinity && !p.angry), r.rnd); for (let i = 0; i < [0, k % 2, 3][w]; i++) { const by = quick.pop()!, self = r.rnd() < .6, out = self ? by : i === 2 && k % 6 === 5 ? (roster.find(p => p.took > 10 && !now.some(s => s.out === p)) ?? quick.pop()!) : quick.pop()!, inn = person(out.took > 10 ? out.took : between(r, 4, 6)); now.push({ by, out, in: inn }) } for (const s of now) roster[roster.indexOf(s.out)] = s.in; swaps.push(now) }
      const jobs: Job[] = start.map(p => ({ at: 0, k: 'join', x: p })); let t = 400; for (let k = 0; k < rings; k++) { jobs.push({ at: t, k: 'ring', x: k }); t += w === 0 ? 400 : k % 3 === (w === 2 ? 0 : 2) ? [0, 7000, 26000][w] : [0, 1300, 1500][w] }
      r.total = N * rings; r.dawn = t + 120000; r.world = { jobs, i: 0, job: null, bell: null, start, on: [] as Person[], by: new Map<Host, Person>(), swaps, ring: -1, rang: [] as number[], news: Array.from({ length: rings }, (_, k) => new Host('news', { number: k + 1 })), soon: [300, 1800, 3000][w], long: 40000, wrong: 0, wrongWhy: '', busy: true, seats: start.slice(), seen: new Map<Person, number>(), hearing: null, debts: [] as [number, Person, number][], tail: [] as number[] };
    },
    consts: r => ({ NEWS_TIME: r.world.soon }),
    api: r => {
      const w = () => r.world, road = (p: Person) => r.world.seats.indexOf(p) % 40, wrong = (p: Person, why: string) => { const s = w(); s.wrong++; s.seen.set(p, 3); s.wrongWhy ||= why; r.blame(why); r.emit('knock') };
      const host = (p: Person): Host => { if (!p.h) { p.h = new Host('person', { name: p.name, hear: method('hear(news=0)', (vm, [x]) => hear(vm, p, x)) }); w().by.set(p.h, p) } return p.h };
      /** quiet() that did nothing is asked again a little later. */
      const idle = (vm: VM, d = 25) => { if (d > 25 || vm.now <= w().job.at + 1) until(r, vm, vm.now + d) };
      const excuse = (p: Person) => { r.good += p.owes.size; p.owes.clear() };
      const enter = (p: Person) => { const s = w(); p.since = s.ring + 1; s.on.push(p) };
      const hear = (vm: VM, p: Person, x: Val): Val => {
        const s = w(), k = s.news.indexOf(x); if (k < 0) { const why = `hear() needs the news from ring(), ${x === undefined ? 'but nothing was given' : `not ${x instanceof Host ? 'a ' + x.kind : typeName(x)}`}`; r.blame(why); raise('TypeError', why) }
        const before = s.hearing; s.hearing = p; r.spend(s.ring >= p.turn ? p.then : p.took); s.hearing = before;
        if (!s.on.includes(p)) { wrong(p, `${p.name} was told about news ${k + 1}, but had already gone home`); return null }
        if (k < p.since) { wrong(p, `${p.name} was told about news ${k + 1}, which is from before they came`); return null }
        const due = p.owes.get(k); if (due === undefined && !p.missed.delete(k)) { wrong(p, `${p.name} was told about news ${k + 1} twice`); return null }
        if (due === undefined) { /* already counted as missed */ } else if (p.owes.delete(k) && vm.now > due) { r.late++; s.seen.set(p, 3); r.blame(`${p.name} heard news ${k + 1} ${vm.now - due} ticks too late`); r.emit('send', { road: road(p), late: true }) } else { r.good++; s.seen.set(p, 4); r.emit('send', { road: road(p), late: false }) }
        for (const q of s.swaps[k]) if (q.by === p) { const i = s.on.indexOf(q.out); if (i < 0) continue; s.on.splice(i, 1); s.seats[s.seats.indexOf(q.out)] = q.in; excuse(q.out); enter(q.in); r.emit('sign', { road: road(q.in) }); const f = (n: string, z: Person) => { try { vm.call(vm.attr(s.bell, n), [host(z)]) } catch (e) { if (e instanceof PyErr) r.blame(`${n}() was called in the middle of a ring and stopped with ${said(vm, e.v)}`); throw e } }; f('leave', q.out); f('join', q.in) }
        return p.angry ? raise('RuntimeError', `${p.name} shouts back: "Not now."`) : null;
      };
      const miss = (p: Person, k: number) => { p.owes.delete(k); p.missed.add(k); r.lost++; w().seen.set(p, 3); r.blame(`${p.name} was never told about news ${k + 1}`); r.emit('lost', { road: Math.max(0, road(p)) }) };
      return {
        ...desk(r), now: vm => vm.now, _hang: (_vm, [b]) => { w().bell = b; return null }, _x: () => { const j = w().job; return j.k === 'join' ? host(j.x) : w().news[j.x] },
        _next: vm => {
          const s = w(); while (s.debts.length && s.debts[0][0] < vm.now) { const [, p, k] = s.debts.shift()!; if (p.owes.has(k)) miss(p, k) } if (r.left <= 0) return false;
          let owed = 0; for (const p of s.on) owed += p.owes.size; s.tail.push(owed); if (s.tail.length > 70) s.tail.shift();
          const j: Job | undefined = s.jobs[s.i]; if (s.busy && s.ring >= 0 && (!j || j.at > vm.now)) { r.spend(1); s.job = { at: vm.now, k: 'quiet' }; return true }
          if (!j) { for (const p of s.on) for (const k of [...p.owes.keys()]) miss(p, k); return r.left > 0 }
          s.i++; s.job = j; s.busy = true; until(r, vm, j.at); if (j.k === 'join') enter(j.x); else { s.ring = j.x; s.seen.clear(); r.emit('knock'); for (const p of s.on) { const due = j.at + ((j.x >= p.turn ? p.then : p.took) > 10 || p.took > 10 ? s.long : s.soon); p.owes.set(j.x, due); s.debts.push([due + 30000, p, j.x]) } s.debts.sort((a: any, b: any) => a[0] - b[0]) } return true;
        },
        _again: (vm, [x]) => { w().busy = vm.truth(x); if (w().busy) idle(vm); return null },
        _oops: (vm, [e]) => { r.spend(4); const k = w().job.k; if (k === 'quiet') idle(vm, 200); r.blame(`${k}() was cut short by ${said(vm, e)}`); return null },
      };
    },
    judge: r => r.world.wrong ? `${r.world.wrong} time${r.world.wrong === 1 ? '' : 's'} somebody was told who should not have been: ${r.world.wrongWhy}` : '',
    view: r => {
      const s = r.world, seats: Person[] = s.seats, n = seats.length;
      return [
        { kind: 'graph', label: s.ring < 0 ? 'The bell and the people who listen' : `News ${s.ring + 1}. Lit when they have heard it`, nodes: [{ x: .5, y: .5, name: 'bell', s: 1 }, ...seats.map((p, i) => ({ x: .5 + .46 * Math.cos(i / n * 2 * Math.PI), y: .5 + .46 * Math.sin(i / n * 2 * Math.PI), name: n <= 16 || s.hearing === p ? p.name : undefined, s: (s.hearing === p ? 2 : s.seen.get(p) ?? (p.owes.has(s.ring) ? 0 : p.since > s.ring ? 1 : 0)) as 0 | 1 | 2 | 3 | 4 }))], edges: seats.map((p, i) => ({ a: 0, b: i + 1, s: (s.hearing === p ? 2 : 0) as 0 | 2 })) },
        { kind: 'line', label: 'News that people are still waiting for', v: s.tail.length ? s.tail.slice() : [0] },
      ];
    },
    hints: [
      'Find the first person who missed the news. Who was told just before them, and what did that person do?',
      'Three different things break one simple loop: the list changes while you walk along it, one error stops everything after it, and one slow person holds up the rest. Which one do you see first?',
      'Walk along a copy, but look again before each call: is this person still here? Catch the error around one person, not around the whole ring. Measure how long each person takes with now(). Leave the slow ones for quiet(), and do only one of them each time.',
      'def tell(self, person, news):\n    start = now()\n    try:\n        person.hear(news)\n    except Exception:\n        ...\n    # remember now() - start for this person, if they are still here\n\ndef ring(self, news):\n    for person in list(self.people):\n        # gone in the meantime?  slow last time?  otherwise tell them\n\ndef quiet(self):\n    # take one (person, news) from the left-over work. Is the person still here?',
    ],
    card: {
      name: 'Observer, or publish and subscribe', plain: 'The one who has news does not need to know who is listening. But every listener can hurt all the others, so each call needs a wall around it: a copy of the list, a caught error, and a queue for the slow ones.',
      work: 'DOM events, Node\'s EventEmitter, Django signals, webhooks, message brokers. They do not all promise the same. The browser looks again before each call, as you did. Node walks along a copy, so a listener removed in the middle is still called, and an error stops the round. In a real system a slow listener gets its own queue and its own worker. Here there is only one pair of hands, so the queue is worked off between rings. Log the caught errors: here nobody asked for that.',
      practise: 'Write a small EventEmitter with on, off, once and emit, then test off() from inside a handler', say: 'Node\'s emit() calls the listeners one by one, on the same thread. What does that mean for a slow one?', twist: 'The queue of a slow listener grows for ever. When do you throw news away, and which news: the oldest or the newest?',
    },
    found: ['The bell rings and, for once, the whole street knows the same thing at the same time. It is only that the bread is late.', 'The bell rope has been spliced. It is neat, patient work, years old, and nobody remembers paying for it. In the bell room the kettle is full. The bell ringer says it always is, and that she lives alone.'],
  },
  {
    id: 'the-right-door', place: 'yard', words: ['Honest visits', 'Cheated', 'Still to come'],
    title: 'The right door', job: 'Write the mind of a coin machine that never cheats', need: [1, .97, .97], sizes: ['1 machine, 10 polite visits', '5 machines, 90 visits', '16 machines, 420 rough visits'], par: 20347,
    brief: [
      'Bram has built a machine that sells lamp oil. It has a coin tray, a motor and a back door. Write the class Machine, its mind. Everything that happens arrives as machine.on(what, value), and you move the coins and the motor through body. The list below says what each thing means.',
      'There are two things people forget. The boy who fills the machine opens the back door when he likes. If the motor is turning, that sale has to end first, and only then does the open door stop the machine, unless he has shut it again. And if a sale gets stuck, the machine is out of order until it is mended, whatever the door does.',
      'Customers are impatient. They press everything at any time. The motor sometimes says "dropped" twice, or long after "stuck". When something makes no sense at that moment, nothing happens. No coin may ever be lost, on either side.',
    ],
    calls: [
      ['Machine(body)', 'you write this', 'One for each machine. body is its tray, its motor and its clock'], ['machine.on(what, value)', 'you write this', 'Called for everything that happens. value is None unless the list says something else'],
      ['"coin", count', 'part of what happens', 'Coins fall into the tray. If the motor is turning, the door is open or the machine is out of order, give them straight back'],
      ['"press", slot', 'part of what happens', 'If the tray holds enough for this slot, start its motor. Otherwise nothing. While the motor turns, buttons do nothing'],
      ['"cancel"', 'part of what happens', 'Give all the coins back, unless the motor is turning'],
      ['"dropped"', 'part of what happens', 'The motor has stopped and the oil is sold. Keep the price, give back the rest'],
      ['"stuck"', 'part of what happens', 'The motor has stopped and nothing is sold. Give everything back. The machine is out of order'],
      ['"mended"', 'part of what happens', 'If the machine was out of order, it is ready to sell again'],
      ['"door", "shut"', 'part of what happens', 'The back door opens or closes. While it is open, give the coins back and sell nothing. If the motor is turning, that sale ends first. Out of order, the door means nothing'],
      ['"alarm", number', 'part of what happens', 'An alarm you set has gone off. If 400 ticks pass after the last coin and no sale has started, give all the coins back'],
      ['body.prices', 'part of the machine', 'A dict: slot to price'], ['body.turn(slot)', 'part of the machine, 3 ticks', 'Starts the motor. Later it says "dropped" or "stuck"'],
      ['body.give(coins)', 'part of the machine, 2 ticks', 'Coins from the tray back to the customer'], ['body.keep(coins)', 'part of the machine, 2 ticks', 'Coins from the tray into the safe'],
      ['body.alarm(ticks)', 'part of the machine, 1 tick', 'After that time on("alarm", number) is called. Returns the number. An alarm cannot be stopped'],
    ],
    start: `# Remembers a few facts and checks them where they matter.
class Machine:
    def __init__(self, body):
        self.body = body
        self.coins = 0
        self.slot = None
        self.broken = False

    def on(self, what, value):
        if what == "coin":
            self.coins += value
            if self.broken:
                self.give_back()
        elif what == "press":
            if not self.broken and self.coins >= self.body.prices[value]:
                self.slot = value
                self.body.turn(value)
        elif what == "cancel":
            self.give_back()
        elif what == "dropped":
            price = self.body.prices[self.slot]
            self.body.keep(price)
            self.coins -= price
            self.give_back()
        elif what == "stuck":
            self.give_back()
            self.broken = True
        elif what == "mended":
            self.broken = False

    def give_back(self):
        self.body.give(self.coins)
        self.coins = 0
`,
    driver: `_make = _class('Machine')
_all = [None] * _many()
while _next():
    try:
        if _kind() == 'new': _all[_who()] = _make(_body())
        elif _kind() != 'away': _all[_who()].on(_kind(), _x())
        _look()
    except Exception as _e:
        _oops(_e)
`,
    setup(r, w) {
      const M = [1, 5, 16][w], n = [10, 90, 420][w], rest = [700, 1000, 1700][w], jobs: any[] = [], ms: Body[] = Array.from({ length: M }, (_, i) => ({ n: i + 1, h: null as any, prices: new Map([['a', between(r, 2, 4)], ['b', between(r, 4, 7)], ['c', between(r, 7, 11)]]), room: 'waiting', held: 0, back: 0, safe: 0, price: 0, last: 0, tray: 0, gave: 0, kept: 0, motor: false, slot: null, ran: null, life: 0, fresh: true, bad: false, visit: -1 }));
      const t = ms.map(() => between(r, 50, 100 + M * 120)); for (let i = 0; i < n; i++) { const m = i % M, v = visit(r, w, ms[m]); v.forEach(([d, k, x], q) => { t[m] += d; jobs.push({ at: t[m], k, x, m, v: i, end: q === v.length - 1, n: jobs.length }) }); t[m] += w ? (r.rnd() < .5 ? between(r, 40, 90) : between(r, REST + GRACE, rest)) : rest }
      jobs.sort((a, b) => a.at - b.at || a.n - b.n); r.total = n; r.dawn = Math.max(...t) + 30000; r.world = { jobs, i: 0, job: null, ms, dead: new Set<number>(), bells: [] as any[], no: 0, at: ms[0], from: 'waiting' as Room, log: [] as [string, boolean][], why: '' };
    },
    api: r => {
      const w = () => r.world, coinsArg = (x: Val, f: string, m: Body) => { const n = int(x, 'coins', 0); if (n > m.tray) raise('ValueError', `${f}(${n}): there ${m.tray === 1 ? 'is' : 'are'} only ${coins(m.tray)} in the tray of machine ${m.n}`); r.spend(2); m.tray -= n; return n };
      const fail = (why: string) => { const s = w(), m: Body = s.at, j = s.job; if (j.v === undefined) j.v = m.visit; s.why = why; s.log.push([why.slice(0, 40), true]); if (!s.dead.has(j.v) && j.v >= 0) { s.dead.add(j.v); r.lost++; r.blame(why); r.emit('lost', { road: m.n - 1 }) } m.bad = true; m.fresh = true };
      const reset = (m: Body) => { m.room = 'waiting'; m.held = m.back = m.safe = m.tray = m.gave = m.kept = 0; m.motor = false; m.fresh = false; m.life++; const life = m.life;
        const guard = () => { if (m.life !== life) raise('RuntimeError', `machine ${m.n} has been taken away. This is its old body`) };
        m.h = new Host('body', { number: m.n, prices: py(m.prices), turn: method('turn(slot)', (_v, [x]) => { guard(); if (!m.prices.has(x)) raise('ValueError', `there is no slot ${_v.repr(x).slice(0, 20)}. The slots are 'a', 'b' and 'c'`); if (m.motor) raise('RuntimeError', `the motor of machine ${m.n} is already turning`); r.spend(3); m.motor = true; m.ran = x; return null }), give: method('give(coins)', (_v, [x]) => { guard(); m.gave += coinsArg(x, 'give', m); return null }), keep: method('keep(coins)', (_v, [x]) => { guard(); m.kept += coinsArg(x, 'keep', m); return null }), alarm: method('alarm(ticks)', (vm, [x]) => { guard(); const d = int(x, 'ticks', 1, 1e6), s = w(); r.spend(1); const e = { at: vm.now + d, k: 'alarm', x: ++s.no, m: m.n - 1, life }; let i = s.bells.length; while (i > 0 && s.bells[i - 1].at > e.at) i--; s.bells.splice(i, 0, e); return e.x }) });
      };
      return {
        ...desk(r), _many: () => w().ms.length, _who: () => w().at.n - 1, _body: () => { reset(w().at); return w().at.h },
        _next: vm => {
          const s = w(); for (; ;) {
            if (r.left <= 0) return false; const f = s.ms.find((m: Body) => m.fresh); if (f) { s.at = f; f.fresh = false; s.job = { k: 'new', v: -1 }; return true }
            const j = s.jobs[s.i], b = s.bells[0], e = b && (!j || b.at <= j.at) ? s.bells.shift() : j ? s.jobs[s.i++] : null; if (!e) return false; const m: Body = s.ms[e.m]; if (e.k === 'alarm' ? e.life !== m.life : s.dead.has(e.v)) continue;
            until(r, vm, e.at); r.spend(1); s.at = m; s.job = e.k === 'alarm' ? { ...e, v: undefined } : e; if (e.k !== 'alarm') { if (m.visit !== e.v) { m.visit = e.v; m.bad = false } } forget(m, e.at); s.from = m.room; if (e.k === 'coin') m.tray += e.x; if ((e.k === 'dropped' || e.k === 'stuck') && m.motor) m.motor = false; if (e.k !== 'alarm') obey(m, e.k, e.x, vm.now);
            return true;
          }
        },
        _look: () => {
          const s = w(), m: Body = s.at, j = s.job; if (j.k === 'new') return null; const turning = m.room === 'turning' || m.room === 'last one', what = `machine ${m.n}, ${TOLD[j.k]}${j.k === 'away' ? '' : s.from === 'waiting' ? ' while it was empty and ready' : s.from === 'counting' ? ' while there were coins in the tray' : s.from === 'turning' ? ' while the motor was turning' : s.from === 'last one' ? ' while the motor was turning and the door was open' : s.from === 'door open' ? ' while the door was open' : ' while it was out of order'}: `;
          const why = m.motor !== turning ? (turning ? 'the motor should be turning' : 'the motor should not be turning') : turning && m.ran !== m.slot ? `the motor turned slot ${m.ran}, but the button was for slot ${m.slot}` : m.gave < m.back ? `${coins(m.back - m.gave)} should have come back by now` : m.gave > m.back ? `${coins(m.gave - m.back)} came back that should not have` : m.kept !== m.safe ? `there should be ${coins(m.safe)} in the safe, but there ${m.kept === 1 ? 'is' : 'are'} ${m.kept}` : '';
          s.log.push([j.k === 'coin' ? `coin ${j.x}` : j.k === 'press' ? `press ${j.x}` : j.k, !!why]); if (s.log.length > 14) s.log.shift(); if (why) { fail(what + why); s.log.pop() } else if (j.end) { s.dead.add(j.v); r.good++; r.emit('send', { road: m.n - 1, late: false }) } return null;
        },
        _oops: (vm, [e]) => { r.spend(2); const s = w(); s.log.push([s.job.k, true]); if (s.log.length > 14) s.log.shift(); if (s.job.k === 'new') { r.blame(`Machine() stopped with ${said(vm, e)}`); const j = s.jobs.slice(s.i).find((q: any) => q.m === s.at.n - 1 && !s.dead.has(q.v)); if (j) { s.dead.add(j.v); r.lost++; s.at.fresh = true } return null } fail(`machine ${s.at.n}, on("${s.job.k}") stopped with ${said(vm, e)}`); s.log.pop(); return null },
      };
    },
    view: r => {
      const s = r.world, m: Body = s.at, here = ROOMS.indexOf(m.room), from = ROOMS.indexOf(s.from), short: Record<Room, string> = { waiting: 'ready', counting: 'coins', turning: 'turning', 'last one': 'last one', 'door open': 'door', broken: 'broken' };
      return [
        { kind: 'graph', label: s.why ? `Where machine ${m.n} should be. Last complaint: ${s.why}` : `Where machine ${m.n} should be now, and the ways out`, nodes: ROOMS.map((n, i) => ({ x: PLACE[i][0], y: PLACE[i][1], name: n, s: i === here ? (m.bad ? 3 : 2) : 0 })), edges: DOORS.map(([a, b]) => ({ a, b, s: a === from && b === here && from !== here ? 4 : a === here ? 1 : 0 })) },
        { kind: 'cells', label: 'What the machines were told last', v: s.log.slice(-8).map((q: any) => q[0]), bad: s.log.slice(-8).map((q: any, i: number) => q[1] ? i : -1).filter((i: number) => i >= 0) },
        { kind: 'cells', label: 'Every machine', v: s.ms.map((q: Body) => short[q.room]), mark: [m.n - 1], bad: s.ms.filter((q: Body) => q.bad).map((q: Body) => q.n - 1) },
      ];
    },
    hints: [
      'Read the first complaint. It names two things: what the machine was told, and what it was doing at that moment. Your code looks hard at the first. Does it look at the second every time?',
      'How many different situations can the machine really be in? Give each one a name. Can it ever be in two of them at once?',
      'Keep one word for the situation instead of several True and False facts. Then every rule is one line: in this situation, told this, do that and go there. If there is no line for it, nothing happens, except that a coin falls back out. "Turning, but the door is waiting" is a situation of its own. And an alarm only counts if its number is the newest one.',
      'def on(self, what, value):\n    rule = RULES.get((self.now, what))\n    if rule:\n        self.now = rule(self, value) or self.now\n    elif what == "coin":\n        self.body.give(value)\n\nRULES = {\n    ("ready", "coin"): add_coin,\n    ("coins", "coin"): add_coin,\n    ("coins", "press"): ...,\n    ("turning", "dropped"): ...,\n    ("turning", "door"): ...,\n    ...\n}',
    ],
    card: {
      name: 'State machine', plain: 'At any moment the thing is in exactly one named state, and a table says what each event does there. Three flags allow eight combinations, even when only four make sense.',
      work: 'Order and payment status, TCP connections, login flows, games, lifts. The late alarm is a real bug too: a timer that was set in an old state must not act on a new one. The double "dropped" is the webhook that arrives twice.',
      practise: 'Draw the states of an online order from cart to refund, then write the table. LeetCode 65 Valid Number can be solved as a state machine', say: 'When two facts really are independent, one flat table of states grows too fast. What do you do then?', twist: 'The machine loses power while the motor is turning. What must be written down before turn(), so that it can wake up in the right state?',
    },
    found: ['A child presses every button at once and holds them down. The machine waits, politely, until she is finished. Then it sells her nothing and gives her back her coin.', 'Bram opens the back of the oldest machine to show you his work, and stops. One spring is not his. It is better than his. He closes the machine again, very gently.'],
  },
];
