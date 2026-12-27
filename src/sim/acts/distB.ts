import { Cls, Deque, Dict, Fn, Inst, List, PSet, Row, Tuple, View, raise, typeName, type Val, type VM } from '../../lang/vm.ts';
import { rng, type Night, type Panel, type Run } from '../run.ts';
import { NAMES, shuffle, int, py, Flt, Host } from '../kit.ts';
import { leak, share } from './distA.ts';

// ---------- shared by the nights where the player's file runs in many places at once ----------
type Ev = { at: number; seq: number; ev: string;[x: string]: any };
const pickOf = <T>(g: () => number, a: T[]): T => a[Math.floor(g() * a.length)];
/** Events by time, the next one last. */
const post = (w: any, at: number, ev: string, x: any = {}) => { if (w.q.length > 20000) raise('RuntimeError', 'so many letters are on the way that nothing moves any more. Does a function that hears a letter always write new ones?'); const e: Ev = { at: Math.round(at), seq: w.seq++, ev, ...x }, q: Ev[] = w.q; let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m].at > e.at || (q[m].at === e.at && q[m].seq > e.seq)) lo = m + 1; else hi = m } q.splice(lo, 0, e) };
/** Runs the next event. The order of events never depends on how much work the player's code does. */
const next = (r: Run, on: Record<string, (e: any) => void>) => { const w = r.world; if (r.left <= 0 || !w.q.length) return false; const e: Ev = w.q.pop(); if (e.at > r.vm.now) { r.waited += e.at - r.vm.now; r.vm.sleep(e.at - r.vm.now) } w.t = e.at; on[e.ev](e); return true };
const lineOf = (r: Run, f: string, m?: string) => { let x = r.vm.g.get(f); if (m && x instanceof Cls) x = x.get(m); return x instanceof Fn ? x.p.lines[0] ?? 0 : 0 };
const blameAt = (r: Run, line: number, why: string) => { r.firstBad ??= { why, line, at: r.vm.now } };
const call = (r: Run, f: Val, name: string, a: Val[]): Val => { const v = r.vm.call(f, a), why = leak(r); if (why) raise('RuntimeError', `${name} ${why}. ${r.world.apart} share no memory, so keep what one of them knows on ${r.world.self}`); return v };
/** What is written on paper is a copy. One tick for each item of a list, dict or set, unless vm is null. */
const paper = (vm: VM | null, x: Val, d = 0): Val => {
  if (d > 12) raise('ValueError', 'a letter cannot hold itself, or lists inside lists without end');
  if (x === null || x === undefined) return null; if (typeof x !== 'object') return x;
  if (x instanceof Flt) return x; const c = (v: Val) => v === null || typeof v !== 'object' ? v : paper(vm, v, d + 1);
  if (x instanceof Row) return new Row(x.a.map(c), x.c); if (x instanceof Tuple) { if (x.a.length > 8) vm?.charge(x.a.length); return new Tuple(x.a.map(c)) }
  if (x instanceof List) { vm?.charge(x.a.length); return new List(x.a.map(c)) } if (x instanceof Deque) { vm?.charge(x.a.length); return new Deque(x.a.map(c), x.max) }
  if (x instanceof PSet) { vm?.charge(x.m.size); const s = new PSet(); s.fz = x.fz; for (const [k, v] of x.m) s.m.set(k, v); return s }
  if (x instanceof Dict) { vm?.charge(x.m.size); const y = new Dict(); y.def = x.def; y.counter = x.counter; for (const [k, v] of x.m) y.m.set(k, [v[0], c(v[1])]); return y }
  if (x instanceof Inst && !x.c.exc) { const y = new Inst(x.c); for (const [k, v] of x.d) y.d.set(k, c(v)); return y }
  return raise('TypeError', `a letter can hold numbers, texts, tuples, lists, dicts, sets and your own objects, but not ${typeName(x)}`);
};
/** The items of anything list-like, or null. */
const items = (x: Val): Val[] | null => x instanceof List || x instanceof Tuple || x instanceof Deque ? x.a : x instanceof PSet ? [...x.m.values()] : x instanceof Dict ? [...x.m.values()].map(e => e[0]) : x instanceof View ? [...x.d.m.values()].map(e => x.k === 'values' ? e[1] : e[0]) : null;
const short = (vm: VM, x: Val, n = 40) => { const s = vm.repr(x ?? null); return s.length > n ? s.slice(0, n - 2) + '..' : s };

// ---------- they-will-agree ----------
const FLEET = 'Gull,Tern,Heron,Petrel,Curlew,Plover,Dunlin,Avocet,Puffin'.split(','), THINGS = 'soap,rope,salt,oil,flour,nails,tar,tea,candles,onions'.split(',');
const WHO = 'the tide,the lamp,the rope,the bell,the cook,the moon,the anchor,my coat,the fog,the captain'.split(','), DOES = 'is late,is low,sings,turns round,is asleep,comes home,knows the way,says no,is still wet'.split(',');
type Did = { k: 'load' | 'need' | 'bought'; n: number; thing: string; idx: number; ship: number; vv: number[] };
type Ship = { name: string; book: Val; vv: number[]; count: number; aboard: number; side: number; sums: number[]; said: Val; s: 0 | 1 | 2 | 3 | 4; lines: Set<number> };
const KINDS = ['total', 'to_buy', 'song'];
/** An 'observed remove' set, from its definition: a thing is on the list if somebody wrote it down and nobody who crossed it off had seen that writing. */
const onList = (w: any, s: Ship, thing: string) => { const a: Did[] = w.did.get(thing), off = a.filter(d => d.k === 'bought' && d.idx < s.vv[d.ship]); return a.some(d => d.k === 'need' && d.idx < s.vv[d.ship] && !off.some(o => o.vv[d.ship] > d.idx)) };

// ---------- whisper-round ----------
const BEAT = 1000, SOON = 24, LATE = 56, DOZE = 22;
type Tower = { me: Inst; up: boolean; since: number; from: number; till: number; stop: number; boats: number; door: any[]; marks: string[]; lines: number[]; last: number };
const STATES = ['up', 'doubt', 'dark'];
/** What may be said about tower x at beat b. Empty: too early to blame anybody. */
const fair = (o: Tower, b: number): string[] => !o.up ? b - o.stop > LATE ? ['dark'] : b - o.stop > SOON ? ['doubt', 'dark'] : [] : b - o.since < SOON && o.since > 0 ? [] : b < o.till + SOON && b >= o.from ? ['up', 'doubt'] : ['up'];

// ---------- find-every-word ----------
const COMMON = 'the,and,of,to,in,we,you,is,for,dear,harbour,ship,sea,night,letter,our'.split(',');
const NOUNS = 'anchor,apple,apron,barrel,basket,bell,blanket,boot,bottle,bread,bridge,broom,bucket,butter,button,cable,candle,carpet,chain,chair,cheese,chimney,clock,cloth,coal,coat,coffee,copper,cradle,cup,curtain,donkey,drum,eel,engine,feather,fiddle,flag,flour,fork,garden,ghost,glass,glove,goose,hammer,hat,herring,honey,hook,iron,jar,kettle,key,knife,ladder,lantern,leather,lemon,lock,map,medal,mirror,mussel,nail,needle,net,oar,onion,oven,oyster,paint,parrot,pearl,pepper,piano,pigeon,pillow,pipe,plum,pump,quilt,razor,ribbon,ring,rope,rudder,saddle,sail,salt,saw,scarf,seal,shell,shovel,silk,sledge,soap,spoon,stamp,stove,sugar,tar,teapot,tent,thimble,timber,trumpet,umbrella,violin,wagon,wax,whale,wheel,whistle,window,wool'.split(',');
type Post = { id: number; words: string[]; n: number; tf: Map<string, number>; sort: 'plain' | 'sheet' | 'shout' };
type Visit = { h: Host; at: number; due: number; post: Post | null; words: string[]; want: number; df: number[]; done: boolean };
type Tome = { h: Host; pages: Map<string, Val[]>; size: number };
const BIND = 700, LOOK = 60;
/** Honest ways to score a letter: BM25 with the usual settings, and some simpler rules of the same kind. A question is only used if all of them find the wanted letter. */
const RULES: ((tf: number, df: number, N: number, rel: number) => number)[] = [[1.2, .75], [2, .75], [1.2, .5], [1, 1]].map(([k, b]) => (tf, df, N, rel) => Math.log(1 + (N - df + .5) / (df + .5)) * tf * (k + 1) / (tf + k * (1 - b + b * rel)));
RULES.push((tf, df, N, rel) => Math.log(N / df) * tf / (tf + rel), (tf, df, N, rel) => Math.log((N + 1) / df) * Math.sqrt(tf) / Math.sqrt(rel));
const writeLetter = (r: Run, id: number, sort: Post['sort']): Post => {
  const g = r.rnd, words: string[] = [], put = (x: string, n: number) => { while (n--) words.push(x) };
  if (sort === 'sheet') { for (const x of shuffle(NOUNS.slice(), g).slice(0, 26 + Math.floor(g() * 10))) put(x, 2 + Math.floor(g() * 3)); for (const c of COMMON) if (g() < .6) put(c, 3 + Math.floor(g() * 6)) }
  else if (sort === 'shout') { put(r.world.loud[Math.floor(g() * r.world.loud.length)], 8 + Math.floor(g() * 8)); for (const x of shuffle(NOUNS.slice(), g).slice(0, 3)) put(x, 1); for (const c of COMMON) if (g() < .35) put(c, 1 + Math.floor(g() * 3)) }
  else { for (const x of new Set([g() < .7 ? r.world.loud[Math.floor(g() * r.world.loud.length)] : NOUNS[0], ...shuffle(NOUNS.slice(), g).slice(0, 1 + Math.floor(g() * 2))])) put(x, 2 + Math.floor(g() * 2)); for (const x of shuffle(NOUNS.slice(), g).slice(0, 3 + Math.floor(g() * 5))) put(x, 1); for (const c of COMMON) if (g() < .35) put(c, 1 + Math.floor(g() * 3)) }
  const tf = new Map<string, number>(); for (const x of words) tf.set(x, (tf.get(x) ?? 0) + 1); return { id, words: shuffle(words, g), n: words.length, tf, sort };
};

// ---------- the-seven-bells ----------
const TICK = 250, WAIT = 9000;
type Op = { id: number; lane: number; set: boolean; name: string | null; from: number; to: number; at: number; due: number; h: Host; tower: number };
/** All captains who gave or got one name: when the first of them was finished, and when the last of them began. */
type Zone = { name: string | null; first: number; last: number; firstOp: Op | null; begun: number };
type Bell = { me: Inst; up: boolean; side: number; stone: Val; line: { at: number; lane: number; set: boolean; name: string }[]; op: Op | null; old: boolean };
const PIER = (o: Op) => `the captain at tower ${o.tower}`;
/** Is this name anywhere in a letter? */
const holds = (x: Val, name: string): boolean => x === name || (x instanceof Dict ? [...x.m.values()].some(e => holds(e[1], name)) : x instanceof Inst ? [...x.d.values()].some(v => holds(v, name)) : !!items(x)?.some(v => holds(v, name)));
/** One single book would give these answers only if the zones of two names do not cross (Gibbons and Korach). Gives the name that was already known, or null. */
const older = (zones: Map<string | null, Zone>, z: Zone, start: number, end: number): Zone | null => {
  const first = Math.min(z.first, end), last = Math.max(z.last, start), fwd = first < last, a = Math.min(first, last), b = Math.max(first, last);
  for (const u of zones.values()) if (u !== z && u.first < Infinity) { const uf = u.first < u.last, c = Math.min(u.first, u.last), d = Math.max(u.first, u.last); if ((fwd && uf && a < d && c < b) || (fwd && !uf && a < c && d < b) || (!fwd && uf && c < a && b < d)) return u } return null;
};

export const distB: Night[] = [
  {
    id: 'they-will-agree', place: 'river', storm: .5, words: ['Right answers', 'Wrong answers', 'Still to ask'], bad: r => r.lost,
    title: 'They will agree', job: 'Keep one book on many ships', need: [1, 1, 1], sizes: ['3 ships, calm sea', '5 ships, storms', '9 ships, one storm after another'], par: 388938,
    brief: ['The supply ships of Lowmere share one book, and every ship carries its own copy. The book holds three things: how many barrels of water the whole fleet has, a list of what to buy, and a song. Each crew writes in its own copy at any time. It never waits for the others.', 'When two ships pass, one hands the other a letter. letter() says what is in it, and hear(letter) takes it in. In a storm, letters come late, in the wrong order, twice, or never. But everything a ship knows is in each letter, so a later one makes up for a lost one.', 'From time to time somebody asks a ship. The answer must fit everything this ship has written itself or heard in a letter. total() counts every barrel once. A thing is on to_buy() if somebody wrote it down, and nobody who crossed it off had seen that writing. So if one ship crosses off the soap while another, far away, writes it down again, the soap stays. And song() never has two lines in one order here and in the other order there.'], calls: [
      ['Book(ship)', 'you write this', 'One copy of the book. ship is the name of its ship, such as \'Gull\''],
      ['book.load(n)', 'you write this', 'n barrels came aboard this ship. Below 0: they were drunk'],
      ['book.total()', 'you write this', 'Return how many barrels the whole fleet has, as far as this ship knows'],
      ['book.need(thing)', 'you write this', 'Somebody aboard writes a thing on the list. It may be on it already'],
      ['book.bought(thing)', 'you write this', 'Somebody aboard crosses it off'],
      ['book.to_buy()', 'you write this', 'Return the things to buy, in any order'],
      ['book.sing(line, after)', 'you write this', 'A new line goes into the song, directly under the line after. None: at the very top. No two lines are the same'],
      ['book.song()', 'you write this', 'Return a list with all lines, from top to bottom'],
      ['book.letter()', 'you write this', 'Return what goes to another ship. You may return self. It is copied on paper, 1 tick for each item of a list, dict or set'],
      ['book.hear(letter)', 'you write this', 'A letter from another ship. It may be old, or a copy of one you know'],
    ],
    start: `# When a letter comes, the book with more changes in it wins.
class Book:
    def __init__(self, ship):
        self.ship = ship
        self.changes = 0
        self.barrels = 0
        self.things = set()
        self.lines = []

    def load(self, n):
        self.changes += 1
        self.barrels += n

    def total(self):
        return self.barrels

    def need(self, thing):
        self.changes += 1
        self.things.add(thing)

    def bought(self, thing):
        self.changes += 1
        self.things.discard(thing)

    def to_buy(self):
        return self.things

    def sing(self, line, after):
        self.changes += 1
        place = self.lines.index(after) + 1 if after in self.lines else 0
        self.lines.insert(place, line)

    def song(self):
        return self.lines

    def letter(self):
        return self

    def hear(self, other):
        if other.changes > self.changes:
            self.changes = other.changes
            self.barrels = other.barrels
            self.things = set(other.things)
            self.lines = list(other.lines)
`,
    driver: `_seat([Book(name) for name in _names])\nwhile _next():\n    pass\n`,
    setup(r, w) {
      const S = [3, 5, 9][w], n = [30, 170, 520][w], g = rng(Math.floor(r.rnd() * 1e9)), songs = [6, 24, 56][w];
      const kinds = shuffle(Array.from({ length: n }, (_, i) => i < songs ? 2 : i < songs + n * .35 ? 0 : 1), r.rnd), asks = kinds.map(k => k === 2 || r.rnd() < .7);
      const text = shuffle(WHO.flatMap(a => DOES.map(b => a + ' ' + b)), r.rnd).slice(0, songs);
      const wd: any = r.world = { w, S, g, q: [], seq: 0, t: 0, ships: [], kinds, asks, text, sung: [] as { ship: number; idx: number }[], did: new Map(THINGS.map(t => [t, [] as Did[]])), order: new Map<number, string>(), ok: [0, 0, 0], n: [0, 0, 0], show: null, fly: [] as { a: number; b: number; till: number }[], storm: false, apart: 'Ships', self: 'self' };
      let t = 100; const step = w ? 60 : 200, turns = [0, 4, 9][w];
      for (let i = 0; i < n; i++) { post(wd, t, 'do', { i }); if (w) for (let j = 0; j < (w === 2 ? 2 : 1); j++) if (r.rnd() < .75) post(wd, t + 5 + j, 'write', {}); t += Math.round(step * (.5 + r.rnd())) + (w ? 0 : 200) }
      for (let i = 0; i < turns; i++) post(wd, 100 + (t - 100) * (i + .15) / turns, 'storm', { on: true, k: 2 + i % 2 }), post(wd, 100 + (t - 100) * (i + .85) / turns, 'storm', { on: false });
      for (let i = 1; i < S; i++) post(wd, t + 9000, 'write', { a: i, b: 0, sure: true }); for (let i = 1; i < S; i++) post(wd, t + 9400, 'write', { a: 0, b: i, sure: true });
      for (let i = 0; i < S; i++) for (let k = 0; k < 3; k++) post(wd, t + 9900 + i * 10, 'ask', { s: i, k });
      r.total = asks.filter(Boolean).length + S * 3; r.dawn = 4e6;
    },
    consts: r => ({ _names: py(FLEET.slice(0, r.world.S)) }),
    api: r => {
      const w = r.world, g: () => number = w.g, of = (s: Ship, m: string, a: Val[] = []): Val => { const f = s.book instanceof Inst ? s.book.c.get(m) : undefined; if (f === undefined) raise('AttributeError', `the ships call book.${m}(), but your Book has no ${m}`); return call(r, r.vm.attr(s.book, m), `Book.${m}`, a) };
      const ask = (s: Ship, k: number) => {
        const v = of(s, KINDS[k]), vm = r.vm; let why = '', show: Panel | null = null; w.n[k]++;
        if (k === 0) { const want = s.sums.length ? w.ships.reduce((a: number, o: Ship, i: number) => a + o.sums[s.vv[i]], 0) : 0, said = typeof v === 'number' ? v : v instanceof Flt ? v.f : null; if (said !== want) { why = `${s.name} says ${short(vm, v)} barrels, but its own pages and its letters make ${want}`; show = { kind: 'cells', label: `Last mistake: barrels, asked on ${s.name}. Red: its answer. Blue: what its letters add up to`, v: [said === null ? short(vm, v, 12) : said, want], bad: [0], mark: [1] } } s.said = said }
        else if (k === 1) {
          const a = items(v), has = new Set(a ?? []), want = THINGS.filter(t => onList(w, s, t)), more = [...has].filter(t => !want.includes(t)), less = want.filter(t => !has.has(t));
          if (!a) why = `to_buy() on ${s.name} gave ${short(vm, v)}. Return a list or a set`;
          else if (more.length) why = `${s.name} still has ${short(vm, more[0])} on its list, but the writing it knows of was crossed off`;
          else if (less.length) why = `${less[0]} is missing on the list of ${s.name}. Somebody wrote it down, and nobody who crossed it off had seen that`;
          if (why) show = { kind: 'cells', label: `Last mistake: the list of ${s.name}. Red: ${more.length ? 'should be gone' : ''}${more.length && less.length ? ', or (with no) ' : ''}${less.length ? 'is missing' : ''}`, v: [...want.filter(t => has.has(t)), ...more.map(t => typeof t === 'string' ? t.slice(0, 9) : short(vm, t, 9)), ...less.map(t => 'no ' + t)].slice(0, 20), bad: Array.from({ length: more.length + less.length }, (_, i) => want.length - less.length + i).filter(i => i < 20) };
        } else {
          const a = items(v), ids = (a ?? []).map(x => w.text.indexOf(x)), got = new Set(ids); let at = 0; const nm = (i: number) => `'${w.text[i]}'`;
          if (!(v instanceof List || v instanceof Tuple || v instanceof Deque)) why = `song() on ${s.name} gave ${typeName(v ?? null)}. Return a list of lines`;
          else if (ids.includes(-1)) { at = ids.indexOf(-1); why = `${s.name} sings ${short(vm, a![at])}, and nobody wrote that line` }
          else if (got.size !== ids.length) { at = ids.findIndex((x, i) => ids.indexOf(x) < i); why = `${s.name} sings ${nm(ids[at])} twice` }
          else if (got.size !== s.lines.size || [...s.lines].some(x => !got.has(x))) { const x = [...s.lines].find(x => !got.has(x)); at = ids.length; why = x === undefined ? `${s.name} sings a line it cannot know` : `${s.name} sings ${ids.length} lines but knows ${s.lines.size}. ${nm(x)} is missing` }
          else if (w.fresh && w.fresh.s === s && ids[w.fresh.after < 0 ? 0 : ids.indexOf(w.fresh.after) + 1] !== w.fresh.i) { at = ids.indexOf(w.fresh.i); why = `${nm(w.fresh.i)} was just written ${w.fresh.after < 0 ? 'at the top of the song' : `directly under ${nm(w.fresh.after)}`} on ${s.name}, but there it stands in another place` }
          else { find: for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const o = w.order.get(ids[j] * 100 + ids[i]); if (o) { at = j; why = `${s.name} sings ${nm(ids[i])} before ${nm(ids[j])}. ${o === s.name ? 'Before, it' : o} sang them the other way round`; break find } } if (!why) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const c = ids[i] * 100 + ids[j]; if (!w.order.has(c)) w.order.set(c, s.name) } }
          if (why) { const lo = Math.max(0, Math.min(at - 3, ids.length - 6)), part = (a ?? []).slice(lo, lo + 6).map(x => typeof x === 'string' ? x.slice(0, 22) : short(vm, x, 22)); if (at >= ids.length) part.push('?'); show = { kind: 'cells', label: `Last mistake: the song on ${s.name}, from line ${lo + 1}. Red: here it goes wrong`, v: part, bad: part.length ? [Math.min(part.length - 1, at - lo)] : [] } }
        }
        s.s = why ? 3 : 4; const road = w.ships.indexOf(s) * 4; if (why) { r.lost++; w.show = show ?? w.show; blameAt(r, lineOf(r, 'Book', KINDS[k]), why); r.emit('lost', { road }) } else { r.good++; w.ok[k]++; r.emit('send', { road, late: false }) }
      };
      const pass = (a: number, b: number, at: number, copies: number[]) => { const s: Ship = w.ships[a], v = paper(r.vm, of(s, 'letter')), vv = s.vv.slice(), lines = [...s.lines]; for (const lag of copies) post(w, at + lag, 'hear', { a, b, v, vv, lines }); w.fly.push({ a, b, till: at + (copies[0] ?? 0) + 200 }); if (w.fly.length > 12) w.fly.shift(); r.emit('link', { road: a * 4, n: b * 4 }) };
      const on: Record<string, (e: any) => void> = {
        do: e => {
          const a = Math.floor(g() * w.S), s: Ship = w.ships[a], k = w.kinds[e.i]; w.fresh = null;
          if (k === 0) { const n = s.aboard > 4 && g() < .5 ? -1 - Math.floor(g() * Math.min(12, s.aboard)) : 2 + Math.floor(g() * 14); s.aboard += n; s.count++; s.vv[a] = s.count; s.sums.push(s.sums[s.sums.length - 1] + n); of(s, 'load', [n]) }
          else if (k === 1) { const thing = pickOf(g, THINGS), d: Did = { k: onList(w, s, thing) && g() < .65 ? 'bought' : 'need', n: 0, thing, idx: s.count, ship: a, vv: s.vv.slice() }; w.did.get(thing).push(d); s.count++; s.vv[a] = s.count; s.sums.push(s.sums[s.sums.length - 1]); of(s, d.k, [thing]) }
          else { const i = w.sung.length, known = [...s.lines], u = g(), after = !known.length || u < .06 ? -1 : u < .55 ? Math.max(...known) : pickOf(g, known); w.sung.push({ ship: a, idx: s.count }); s.lines.add(i); s.count++; s.vv[a] = s.count; s.sums.push(s.sums[s.sums.length - 1]); of(s, 'sing', [w.text[i], after < 0 ? null : w.text[after]]); w.fresh = { s, i, after } }
          if (!w.w) for (let b = 0; b < w.S; b++) if (b !== a) pass(a, b, w.t, [20 + Math.floor(g() * 60)]);
          if (w.asks[e.i]) post(w, w.t + (k === 2 ? 0 : w.w ? 2 : 90), 'ask', { s: k === 2 || g() < .5 ? a : Math.floor(g() * w.S), k });
        },
        ask: e => ask(w.ships[e.s], e.k),
        write: e => {
          w.fresh = null; if (e.sure) return pass(e.a, e.b, w.t, [20]); const a = Math.floor(g() * w.S), near = w.ships.flatMap((o: Ship, i: number) => i !== a && o.side === w.ships[a].side ? [i] : []); if (!near.length) return;
          const u = g(), lag = 10 + Math.floor(g() * 200) + (g() < .15 ? Math.floor(g() * 4000) : 0); pass(a, pickOf(g, near), w.t, u < .12 ? [] : u < .28 ? [lag, lag + 100 + Math.floor(g() * 4000)] : [lag]);
        },
        hear: e => { w.fresh = null; const s: Ship = w.ships[e.b]; of(s, 'hear', [paper(null, e.v)]); e.vv.forEach((n: number, i: number) => { if (n > s.vv[i]) s.vv[i] = n }); for (const x of e.lines) s.lines.add(x) },
        storm: e => { w.storm = e.on; if (e.on) r.emit('strike'); const mix = shuffle(w.ships.map((_: any, i: number) => i), g); mix.forEach((i: number, j: number) => { w.ships[i].side = e.on ? j % e.k : 0; r.emit(e.on && j % e.k ? 'dark' : 'light', { road: i * 4 }) }) },
      };
      return {
        _seat: (_v, [l]) => { w.ships = l.a.map((book: Val, i: number): Ship => ({ name: FLEET[i], book, vv: Array(w.S).fill(0), count: 0, aboard: 0, side: 0, sums: [0], said: 0, s: 0, lines: new Set() })); share(r); return null },
        _next: () => next(r, on),
      };
    },
    view: r => {
      const w = r.world, S = w.S; if (!w.ships.length) return []; const K = 1 + Math.max(...w.ships.map((s: Ship) => s.side)), mid = [[.5, .5], [.2, .5], [.8, .5], [.5, .22]], seat = Array(4).fill(0);
      const nodes = w.ships.map((s: Ship) => { const [x, y] = K === 1 ? mid[0] : K === 2 ? mid[1 + s.side] : [[.2, .7], [.8, .7], [.5, .2]][s.side], n = w.ships.filter((o: Ship) => o.side === s.side).length, a = 6.283 * seat[s.side]++ / n - 1.2, k = K === 1 ? .42 : .17; return { x: x + k * Math.cos(a), y: y + k * Math.sin(a), name: `${s.name} ${s.said ?? '?'}`, s: s.s } });
      return [
        { kind: 'graph', label: `Ships, and the barrels each last counted. Blue, red: last answer right or wrong${w.storm ? '. Storm' : ''}`, nodes, edges: w.fly.filter((f: any) => f.till > w.t).map((f: any) => ({ a: f.a, b: f.b, s: 2 as const })) },
        { kind: 'bars', label: 'Right answers so far, in percent', v: [0, 1, 2].map(k => w.n[k] ? Math.floor(100 * w.ok[k] / w.n[k]) : 100), names: ['barrels', 'list', 'song'], max: 100, bad: [0, 1, 2].filter(k => w.ok[k] < w.n[k]) },
        w.show ?? { kind: 'cells', label: 'No mistake yet. The first wrong answer will be shown here', v: [] },
      ];
    },
    hints: ['Look at the three bars. Which of the three breaks first? Find a storm: two ships write at the same time, and then they meet. What does hear() do with the work of the smaller book?', 'A letter may come twice, late, or in the wrong order. So hear() must not add things up. What could a ship write down so that hearing the same letter again changes nothing, and the order of letters does not matter?', 'Never keep only the result. Keep who said what. For the barrels, give every ship its own line, which only that ship changes, and take the newer line when two differ. For the list, give each writing its own tag, such as (number, ship), and cross off tags, not things. For the song, a line remembers its tag and the line above it, and the order is worked out only when somebody sings.', `self.loaded = {}     # ship -> barrels that ever came aboard
self.drunk = {}      # ship -> barrels that were ever drunk
self.notes = {}      # tag -> thing
self.crossed = set() # tags
self.lines = {}      # line -> (tag, after)

def hear(self, other):
    for ship, n in other.loaded.items():
        self.loaded[ship] = max(...)
    self.notes.update(other.notes)
    self.crossed |= other.crossed
    ...
# song(): begin with after = None.
# Several lines under the same one? The newest tag stands first.
# So a new tag needs a number above every number this ship has seen.`],
    card: { name: 'CRDTs: data that merges without asking anybody (counters, sets, text)', plain: 'Choose a form of the data where merging is like taking a union or a maximum: the order does not matter, grouping does not matter, and doing it twice changes nothing. Then every copy that has heard the same news shows the same thing, and nobody ever waits.', work: 'You built a PN-counter, an observed-remove set and the idea behind RGA, a list for text. Redis Enterprise and Riak use the first two for copies in several regions. Yjs and Automerge use close relatives of the third for shared editing. A CRDT gives you agreement in the end, not at each moment: two ships can still drink the same last barrel, so a limit such as "never below zero" needs real agreement first.', practise: 'Write merge(a, b) for your set and test with random data that merge(a, b) == merge(b, a), merge(a, a) == a and merge(a, merge(b, c)) == merge(merge(a, b), c)', say: 'Two people edit the same shopping list on a train without a network. Why is "the last write wins" a bad rule, and what do you lose if you use it anyway?', twist: 'Your crossed-off tags stay for ever. When is it safe to throw one away? And two crews each write a whole verse in the same place at the same time: can the two verses end up mixed line by line?' },
    found: ['Nine ships come home from nine storms and lay their books side by side on the table. Brother Ives reads all of them. It takes him one reading.', 'The song has 56 lines now. Nobody remembers who wrote which, and every crew says that the best one is theirs.'],
  },
  {
    id: 'whisper-round', place: 'network', storm: .4, words: ['Right answers', 'Wrong answers', 'Still to ask'], bad: r => r.lost,
    title: 'A round of whispers', job: 'Know which towers still have a light', need: [1, .95, .95], sizes: ['5 towers', '12 towers, sleepers, fog', '24 towers, sleepers, fog, blind spots'], par: 540534,
    brief: ['Along the coast stand towers, each with a lamp and a keeper. No tower can see all the others. But a captain may ask any tower about any other one: is its lamp up? A wrong answer puts a ship on the rocks.', 'Every tower runs your file. Time goes in beats, and on each beat a tower has 2 boats for letters. Some letters are lost, some are late, some come twice, and a few pairs of towers never reach each other at all. Whatever your tower believes, it writes down with mark(me, tower, word). The captains read these marks.', 'A tower that stops must be marked \'doubt\' or \'dark\' everywhere after SOON beats, and \'dark\' after LATE beats. A tower that works must be \'up\'. But keepers fall asleep: a sleeper does nothing for up to DOZE beats and then goes on as before. You may doubt a sleeper, but never call them dark. And a tower that comes back after a real stop has forgotten everything. It must be \'up\' again everywhere after SOON beats.'], calls: [
      ['TOWERS', 'free', 'How many towers there are. Their names are 0, 1, 2 and so on'],
      ['SOON', 'free', '24. After so many beats without a light, \'up\' is wrong'],
      ['LATE', 'free', '56. After so many beats without a light, only \'dark\' is right'],
      ['DOZE', 'free', '22. No keeper sleeps for more beats than this'],
      ['on_start(me)', 'you write this', 'Tower me.id lights its lamp, at the beginning or after a stop. Whatever it knew before is gone'],
      ['on_beat(me)', 'you write this', 'One beat of tower me. It is not called while the keeper sleeps'],
      ['on_letter(me, letter)', 'you write this', 'letter.sender is a tower, letter.words is what it sent'],
      ['send(me, to, words)', '1 tick', 'Put a letter in a boat: numbers, texts, lists, dicts, sets. Each item of a list, dict or set costs 1 tick more. False if both boats of this beat are gone. A boat to yourself is wasted'],
      ['mark(me, tower, word)', 'free', 'What me believes about a tower: \'up\', \'doubt\' or \'dark\'. A mark stays until you change it. At the start all are \'up\''],
    ],
    start: `# Each tower tells the others in turn: I am here.
# A tower that says nothing for a while must be dark.
def on_start(me):
    me.beat = 0
    me.turn = me.id
    me.heard = {}

def on_beat(me):
    me.beat += 1
    for _ in range(2):
        me.turn += 1
        if me.turn % TOWERS == me.id:
            me.turn += 1
        send(me, me.turn % TOWERS, 'here')
    for tower in range(TOWERS):
        if tower != me.id:
            quiet = me.beat - me.heard.get(tower, 0)
            mark(me, tower, 'dark' if quiet > 10 else 'up')

def on_letter(me, letter):
    me.heard[letter.sender] = me.beat
`,
    driver: `class Tower:\n    def __init__(self, id):\n        self.id = id\n_seat([Tower(i) for i in range(TOWERS)])\nwhile _next():\n    pass\n`,
    setup(r, w) {
      const N = [5, 12, 24][w], B = [70, 150, 180][w], per = [1, 3, 6][w], g = rng(Math.floor(r.rnd() * 1e9));
      const wd: any = r.world = { w, N, B, g, q: [], seq: 0, t: 0, beat: 0, of: [], loss: [0, .12, .15][w], wall: new Set<number>(), show: null, notes: 0, apart: 'Towers', self: 'me, such as me.beat' };
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b && w && r.rnd() < [0, .06, .1][w]) wd.wall.add(a * 100 + b);
      // Tower 0 always goes out early: it is the one that everybody would make the centre.
      const rest = shuffle(Array.from({ length: N - 1 }, (_, i) => i + 1), r.rnd), at = (lo: number, hi: number) => Math.floor(B * (lo + (hi - lo) * r.rnd()));
      const plan: any[] = [{ b: at(.12, .18), i: 0, k: 'stop' }]; let j = 0;
      for (let i = 0; i < [0, 1, 3][w]; i++) plan.push({ b: at(.1, .65), i: rest[j++], k: 'stop' });
      for (let i = 0; i < [0, 2, 5][w]; i++) { const b = at(.28, .42), x = rest[j++]; plan.push({ b, i: x, k: 'stop' }, { b: b + 25 + Math.floor(r.rnd() * 20), i: x, k: 'back' }) }
      for (let i = 0; i < [0, 4, 9][w]; i++) { const x = rest[j + i % [1, 3, 8][w]], b = Math.floor(B * (.06 + (i + r.rnd() * .5) / [1, 5, 11][w])); plan.push({ b, i: x, k: 'doze', len: DOZE - Math.floor(r.rnd() * 5) }) }
      wd.plan = plan; for (let b = 1; b <= B; b++) { post(wd, b * BEAT, 'beat', { b }); if (b > 2) for (let i = 0; i < per; i++) post(wd, b * BEAT + BEAT - 40 + i, 'ask', { b }) }
      r.total = (B - 2) * per; r.dawn = 2e7;
    },
    consts: r => ({ TOWERS: r.world.N, SOON, LATE, DOZE }),
    api: r => {
      const w = r.world, g: () => number = w.g, fn = (f: string, a: Val[]) => { const x = r.vm.g.get(f); if (x === undefined) raise('NameError', `the towers look for a function called ${f}, but your file does not have one`); return call(r, x, f, a) };
      const who = (me: Val, f: string): Tower => w.of.find((o: Tower) => o.me === me) ?? raise('TypeError', `${f}() needs the tower itself first: ${f}(me, ...)`);
      const awake = (o: Tower) => o.up && !(w.beat >= o.from && w.beat < o.till);
      const hand = (o: Tower, e: any) => { o.last = w.beat; fn('on_letter', [o.me, new Host('letter', { sender: e.a, words: paper(null, e.v) })]) };
      const start = (o: Tower) => { const id = o.me.d.get('id'); o.me.d.clear(); o.me.d.set('id', id); o.up = true; o.marks.fill('up'); o.boats = 0; o.door = []; fn('on_start', [o.me]) };
      const on: Record<string, (e: any) => void> = {
        beat: e => {
          w.beat = e.b; for (const p of w.plan) if (p.b === e.b) { const o: Tower = w.of[p.i]; if (p.k === 'stop') { o.up = false; o.stop = e.b; r.emit('dark', { road: p.i }) } else if (p.k === 'back') { o.since = e.b; o.from = o.till = 0; start(o); r.emit('light', { road: p.i }) } else { o.from = e.b; o.till = e.b + p.len } }
          const turn = Math.floor(g() * w.N); for (let i = 0; i < w.N; i++) { const o: Tower = w.of[(i + turn) % w.N]; if (!awake(o)) continue; o.boats = 2; const d = o.door; o.door = []; for (const x of d) hand(o, x); o.last = e.b; fn('on_beat', [o.me]) }
        },
        come: e => { const o: Tower = w.of[e.b]; if (!o.up) return; if (!awake(o)) { if (o.door.length < 60) o.door.push(e); return } hand(o, e) },
        ask: e => {
          const b = e.b, can = w.of.filter((o: Tower) => awake(o) && b >= o.till + 2 && (o.since === 0 || b - o.since >= SOON)), who: Tower = pickOf(g, can), x = w.of.indexOf(who), young = who.since > 0 && b - who.since <= LATE + 2;
          const kinds: number[][] = [[], [], [], [], []]; w.of.forEach((o: Tower, i: number) => { if (i === x) return; const f = fair(o, b); if (!f.length || (!o.up && (young || who.till > o.stop || b - o.stop > LATE * 2))) return; if (o.up && o.till && b >= o.from && b < o.till + SOON) { if (b - o.from > 7 && b < o.till + 2) kinds[1].push(i) } else kinds[!o.up ? f.length === 1 ? 3 : 2 : o.since && b - o.since < 60 ? 4 : 0].push(i) });
          const some = kinds.flatMap((k, i) => k.length ? i === 1 || i === 4 ? [k, k, k] : [k] : []); if (!some.length) { r.good++; return } const i = pickOf(g, pickOf(g, some)), o: Tower = w.of[i], ok = fair(o, b), said = who.marks[i];
          if (ok.includes(said)) { r.good++; r.emit('send', { road: i, late: false }); return }
          const fact = !o.up ? `went out ${b - o.stop} beats ago` : b >= o.from && b < o.till ? `only sleeps, for ${b - o.from} beats now` : o.till && b - o.till < SOON ? `woke up ${b - o.till} beats ago` : o.since ? `came back ${b - o.since} beats ago` : 'has a light and never slept';
          r.lost++; w.show = { x, i, said, b, fact }; blameAt(r, who.lines[i] || lineOf(r, 'on_beat'), `tower ${x} says '${said}' about tower ${i}, but tower ${i} ${o.up && !(b >= o.from && b < o.till) && !o.since && o.till ? 'is awake again' : fact}`); r.emit('lost', { road: i });
        },
      };
      return {
        _seat: (_v, [l]) => { w.of = l.a.map((me: Inst): Tower => ({ me, up: true, since: 0, from: 0, till: 0, stop: 0, boats: 0, door: [], marks: Array(w.N).fill('up'), lines: Array(w.N).fill(0), last: 0 })); share(r); for (const o of w.of) start(o); return null },
        _next: () => next(r, on),
        mark: (vm, [me, t, s]) => { const o = who(me, 'mark'), i = int(t, 'tower', 0, w.N - 1); if (!STATES.includes(s)) raise('ValueError', `a mark is 'up', 'doubt' or 'dark', not ${short(vm, s)}`); if (o.marks[i] !== s) { o.marks[i] = s; o.lines[i] = vm.blameLine() } return null },
        send: (vm, [me, t, x]) => {
          const o = who(me, 'send'), b = int(t, 'to', 0, w.N - 1), a = w.of.indexOf(o); r.spend(1); if (o.boats <= 0) return false; o.boats--; w.notes++; const v = paper(vm, x), far = w.wall.has(a * 100 + b), u = g(), lag = BEAT * (.1 + g() * .8) + (g() < .08 && w.w ? BEAT * (1 + Math.floor(g() * 3)) : 0), again = g() < .05 && w.w;
          if (a === b || far || u < w.loss) return true; const base = Math.max(w.t, w.beat * BEAT); post(w, base + lag, 'come', { a, b, v }); if (again) post(w, base + lag + BEAT * (1 + g() * 4), 'come', { a, b, v }); return true;
        },
      };
    },
    view: r => {
      const w = r.world, N = w.N; if (!w.of.length) return []; const b = w.beat, v: number[] = [];
      for (let x = 0; x < N; x++) { const a: Tower = w.of[x], off = !a.up || (b >= a.from && b < a.till), young = a.since > 0 && b - a.since <= LATE; for (let i = 0; i < N; i++) { const o: Tower = w.of[i], slept = a.till > o.stop, s = a.marks[i], ok = fair(o, b); v.push(off || x === i ? 0 : ok.length && !ok.includes(s) && (o.up || !(young || slept)) ? 3 : s === 'up' ? 1 : s === 'doubt' ? 2 : 4) } }
      const s = w.show, rest = w.of.map((o: Tower) => Math.min(99, b - o.last));
      return [
        { kind: 'grid', label: 'What each tower (row) says of the others. Grey: up. Yellow: doubt. Blue: dark. Red: wrong', w: N, v },
        { kind: 'bars', label: 'Beats since each tower really last moved. Blue: asleep. Red: out. Line: SOON', v: rest, names: rest.map((_: number, i: number) => String(i)), max: LATE + 10, limit: SOON, mark: w.of.flatMap((o: Tower, i: number) => o.up && b >= o.from && b < o.till ? [i] : []), bad: w.of.flatMap((o: Tower, i: number) => o.up ? [] : [i]) },
        s ? { kind: 'cells', label: `Last wrong answer, beat ${s.b}: tower ${s.x} about tower ${s.i}, which ${s.fact}`, v: [`said ${s.said}`], bad: [0] } : { kind: 'cells', label: 'No wrong answer yet', v: [] },
      ];
    },
    hints: ['Count the boats. With 5 towers, two boats a beat reach everybody every second beat. How long does a round take with 24 towers? And what if the one letter of that round is lost, or the two towers never reach each other?', 'Must tower 3 hear from tower 9 itself? It is enough to meet somebody who has news of tower 9. If each tower passes on all the news it has, to any two others, how many beats does news need to reach 24 towers?', 'Each tower counts its own beats. A letter carries the newest number you know of every tower, and it goes to two towers picked at random. For each tower remember the biggest number, and the beat of yours when it last grew. A number that stands still for a while is a reason for doubt, and much later a reason to say dark. If it grows again, everything is forgiven. Now think of a tower that comes back: its count starts at 0, and everybody has seen a bigger one.', `def on_beat(me):
    me.beat += 1
    me.count[me.id] += 1
    for to in random.sample(range(TOWERS), 2):
        send(me, to, me.count)
    for tower in range(TOWERS):
        quiet = me.beat - me.grew[tower]
        mark(me, tower, ...)      # two limits, one early and one late

def on_letter(me, letter):
    for tower, n in letter.words.items():
        if n > me.count[tower]:
            ...
            # and if tower is me.id, somebody remembers my old life`],
    card: { name: 'Gossip and failure detection with suspicion', plain: 'Tell a few others at random, and let them tell a few more: news reaches everyone in about log n rounds, with no centre that can fail. From silence alone nobody can tell slow from dead, so doubt early, decide late, and let the doubted one prove itself with a newer number.', work: 'Cassandra passes heartbeat numbers around in this way. Consul uses SWIM: each member pings one other per round, asks some friends to try as well before it doubts, and spreads "suspect" and "dead" with a number that only the suspect may raise. In both, a restarted node must begin above its old number. Cassandra uses the start time for that. Simplified here: towers know the list of names from the beginning, and beats have the same length everywhere.', practise: 'Simulate 1,000 nodes in 30 lines: each round, everyone who knows a secret tells 2 random others. Print how many know it after each round, then lose 30% of the letters and compare', say: 'Your service was declared dead and replaced, but it was only stopped by a 20 second garbage collection. What do you change, and what does that cost you?', twist: 'The table in each letter has one number per tower. With 5,000 towers that is too much for each beat. What would you send instead, and how would you keep a tower from waiting for ever for its first bit of news?' },
    found: ['All night a small word goes from tower to tower: still here, still here. By morning everybody has heard it from somebody who heard it from somebody.', '"I once slept through a whole day," says Brother Ives. "When I woke up, they had already chosen the flowers."'],
  },
  {
    id: 'find-every-word', place: 'office', storm: .5, words: ['Found', 'Not found or late', 'Still to ask'],
    title: 'Find every word', job: 'Find the letter that somebody half remembers', need: [1, .93, .93], sizes: ['30 letters, 12 questions', '240 letters, 80 questions, lightning', '760 letters, 180 questions, lightning'], par: 893604,
    brief: ['Every letter that ever came to Lowmere is copied for the chapel, and Brother Ives never throws one away. People come and ask for one of them. They remember two or three words of it and nothing else. Give them up to three letters. If theirs is one of the three, they go home happy.', 'New letters keep coming between the questions, and somebody may ask for one that came a moment ago. Some letters are short. Some are long news sheets that mention everything. Some only shout one word again and again.', 'Lightning wipes out what your program remembers. Books on the shelf survive. After lightning, the runner brings again each letter that you took since your last bind(). A book can never be changed. But you can sew some books together into a new one.'], calls: [
      ['is_open()', 'free', 'True while questions are still to come'],
      ['next_visit()', '2 ticks', 'Who comes next. Sleeps until somebody does. .kind is \'letter\' or \'question\''],
      ['visit.id, visit.words', 'part of a letter', 'Its number, and the list of its words. Reading costs 1 tick for each word'],
      ['visit.words, visit.due', 'part of a question', 'A small tuple of words, and the last tick for the answer'],
      ['visit.letters, visit.mean', 'part of a question', 'How many letters have come so far, and how many words they have on average'],
      ['answer(visit, ids)', '10 ticks', 'Up to three letter numbers'],
      ['bind(pages)', '60 ticks, and 1 for each entry', `Put a new book on the shelf. pages is a dict: a word, and a list of entries. An entry is a number, a text or a small tuple. At most ${BIND} entries. No letter has more than 60 different words`],
      ['books()', 'free', 'A list of all books on the shelf. book.size is the number of its entries'],
      ['look(book, word)', `${LOOK} ticks`, 'The list of entries for this word in this book, or an empty list. Walking through it costs 1 tick for each entry'],
      ['sew(some_books)', '60 ticks, and 2 for each entry', 'Make one new book from a list of books, of any size. The lists for the same word are joined. The old books are gone'],
    ],
    start: `# Keeps all letters, and reads through all of them for each question.
letters = {}
while is_open():
    visit = next_visit()
    if visit.kind == 'letter':
        letters[visit.id] = visit.words
    else:
        score = {}
        for id, words in letters.items():
            score[id] = 0
            for word in words:
                if word in visit.words:
                    score[id] += 1
        best = sorted(score, key=score.get, reverse=True)
        answer(visit, best[:3])
`,
    setup(r, w) {
      const L = [30, 240, 760][w], Q = [12, 80, 180][w], gapOf = [[2000, 4000], [900, 4500], [1000, 8500]][w], DUE = [9000, 14000, 26000][w], posts: Post[] = [], visits: Visit[] = [], list = new Map<string, Post[]>(); let t = 50, sum = 0; r.world = { loud: shuffle(NOUNS.slice(), r.rnd).slice(0, [30, 12, 26][w]) };
      const plan = shuffle(Array.from({ length: L + Q - 8 }, (_, i) => i < L - 8), r.rnd); plan.unshift(...Array(8).fill(true)); let lastWord = '';
      for (const isLetter of plan) {
        t += 1 + Math.floor(gapOf[isLetter ? 0 : 1] * (.6 + .8 * r.rnd()));
        if (isLetter) { const u = r.rnd(), p = writeLetter(r, posts.length + 1, !w ? 'plain' : u < .16 ? 'sheet' : u < .4 ? 'shout' : 'plain'); posts.push(p); sum += p.n; for (const x of p.tf.keys()) { const l = list.get(x); if (l) l.push(p); else list.set(x, [p]) } visits.push({ h: new Host('visit', { kind: 'letter', id: p.id, words: py(p.words) }), at: t, due: 0, post: p, words: [], want: 0, df: [], done: false }); continue }
        const N = posts.length, mean = sum / N; let words: string[] = [], want = 0, hard = 0;
        // Look for a question with one clear answer. Late in the search, take one that is a little less tricky.
        for (let go = 0; go < 60 && !want; go++) {
          const p = posts[r.rnd() < .25 ? N - 1 - Math.floor(r.rnd() * Math.min(6, N)) : Math.floor(r.rnd() * N)]; if (p.sort !== 'plain') continue; const top = [...p.tf].filter(([x, n]) => n > 1 && !COMMON.includes(x)).map(e => e[0]); if (top.length < 2) continue;
          words = shuffle([...shuffle(top, r.rnd).slice(0, 2), ...(r.rnd() < .7 ? [COMMON[Math.floor(r.rnd() * COMMON.length)]] : [])], r.rnd); if (words.join() === lastWord) continue; const seen = new Set<Post>(); for (const x of words) if (!COMMON.includes(x)) for (const q of list.get(x)!) seen.add(q);
          const rank = (f: (q: Post) => number, slack: number) => { const mine = f(p) * slack; let k = 1; for (const q of seen) if (q !== p && f(q) >= mine) k++; return k };
          const plain = rank(q => words.reduce((a, x) => a + (q.tf.get(x) ?? 0), 0), 1); if (w && N > 40 && go < 30 && plain < 4) continue;
          if (RULES.some(f => rank(q => words.reduce((a, x) => a + (q.tf.has(x) ? f(q.tf.get(x)!, list.get(x)!.length, N, q.n / mean) : 0), 0), .93) > 2)) continue;
          const logs = new Map(words.map(x => [x, Math.log(1 + N / (list.get(x)?.length ?? N))])), idf = (x: string) => logs.get(x)!, share = rank(q => words.reduce((a, x) => a + (q.tf.get(x) ?? 0) * idf(x) / q.n, 0), 1), rare = rank(q => words.reduce((a, x) => a + (q.tf.get(x) ?? 0) * idf(x), 0), 1), has = rank(q => words.reduce((a, x) => a + (q.tf.has(x) ? idf(x) : 0), 0), 1);
          hard = [plain, rare, share, has].filter(k => k > 3).length; if (w && N > 40 && hard < (go < 40 ? 3 : 2) && go < 55) continue; want = p.id;
        }
        if (!want) { const p = posts.filter(q => q.sort === 'plain').pop() ?? posts[N - 1]; words = [...p.tf.keys()].filter(x => !COMMON.includes(x)).slice(0, 5); want = p.id }
        lastWord = words.join(); visits.push({ h: new Host('visit', { kind: 'question', words: new Tuple(words), due: t + DUE, letters: N, mean: new Flt(mean) }), at: t, due: t + DUE, post: null, words, want, df: words.map(x => list.get(x)?.length ?? 0), done: false });
      }
      r.world = { visits, posts, next: 0, again: [] as Visit[], hot: [] as Visit[], hand: [] as Visit[], real: new Map(visits.map(v => [v.h, v])), shelf: [] as Tome[], tomes: new Map(), last: null, bad: null, bolts: Array.from({ length: [0, 2, 6][w] }, (_, i) => Math.floor(t * (i + .3 + r.rnd() * .5) / [1, 2, 6][w])), fuse: 0, bound: 0 };
      r.total = Q; r.dawn = t + 400000;
    },
    reboot: r => { const w = r.world, back = [...w.hot, ...w.hand.filter((v: Visit) => !v.done)]; w.again = [...back, ...w.again].sort((a: Visit, b: Visit) => a.at - b.at); w.hot = []; w.hand = [] },
    api: r => {
      const w = r.world, bolt = () => { if (w.bolts.length && r.vm.now >= w.bolts[0] && r.left > 0) { if (w.fuse-- <= 0) { w.bolts.shift(); w.fuse = Math.floor(r.rnd() * 9); r.strike() } } };
      const entries = (pages: Val): [Map<string, Val[]>, number] => { if (!(pages instanceof Dict)) raise('TypeError', `bind() needs a dict such as {'rope': [entry, entry]}, not ${typeName(pages ?? null)}`); const m = new Map<string, Val[]>(); let n = 0; for (const [k, v] of pages.m.values()) { if (typeof k !== 'string') raise('TypeError', `the keys of a book are words, not ${typeName(k)}`); const a = items(v); if (!a || v instanceof Dict) return raise('TypeError', `the entries for '${k.slice(0, 20)}' must be a list, not ${typeName(v)}`); for (const x of a) if (!(x === null || typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string' || x instanceof Flt || (x instanceof Tuple && x.a.length <= 8 && x.a.every((y: Val) => y === null || typeof y !== 'object' || y instanceof Flt)))) raise('TypeError', `an entry can be a number, a text or a small tuple of them, not ${typeName(x)}`); m.set(k, a.slice()); n += a.length } return [m, n] };
      const shelve = (pages: Map<string, Val[]>, size: number) => { const b: Tome = { h: new Host('book', { size }), pages, size }; w.shelf.push(b); w.tomes.set(b.h, b); return b.h };
      const tome = (h: Val, f: string): Tome => { const b = w.tomes.get(h); if (!b) raise('TypeError', `${f}() needs a book from books(), not ${typeName(h ?? null)}`); if (!w.shelf.includes(b)) raise('ValueError', 'that book is gone: it was sewn into another one. Ask books() again'); return b };
      return {
        next_visit: vm => { let v: Visit | undefined = w.again.shift(); if (!v) { v = w.visits[w.next] as Visit | undefined; if (!v) return raise('RuntimeError', 'nobody else will come tonight. Answer the questions you still hold'); if (v.at > vm.now) { r.waited += v.at - vm.now; vm.sleep(v.at - vm.now) } w.next++ } vm.charge(2); if (v.post) { w.hot.push(v); r.emit('arrive', { id: v.post.id }) } else { w.hand.push(v); r.emit('knock') } bolt(); return v.h },
        answer: (vm, [h, ids]) => {
          const v: Visit = w.real.get(h) ?? raise('TypeError', `answer() needs a visit with a question, not ${typeName(h ?? null)}`); if (v.post) raise('ValueError', 'that visit is a letter. Only questions need an answer'); if (v.done) raise('ValueError', 'you already answered that question');
          const a = items(ids); if (!a) return raise('TypeError', `the answer is a list of up to three letter numbers, not ${typeName(ids ?? null)}`); if (a.length > 3) raise('ValueError', `at most three letters, but you gave ${a.length}`); vm.charge(10); v.done = true; w.last = v; const road = v.want % 40, ok = a.includes(v.want);
          if (!ok) { w.bad = { v, ids: a.filter(x => typeof x === 'number' && w.posts[x - 1]) }; r.lost++; r.blame(`somebody asked for ${v.words.join(', ')} and wanted letter ${v.want}. You gave ${a.length ? short(vm, new List(a)) : 'nothing'}`); r.emit('lost', { road }) } else if (vm.now > v.due) { r.late++; r.blame(`the answer for ${v.words.join(', ')} was right, but ${vm.now - v.due} ticks late`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) }
          bolt(); return null;
        },
        bind: (vm, [p]) => { const [m, n] = entries(p); if (n > BIND) raise('ValueError', `${n} entries are too many for one binding. A new book holds at most ${BIND}`); vm.charge(60 + n); bolt(); w.hot = []; w.bound++; r.emit('fetch', { n: w.shelf.length }); return shelve(m, n) },
        books: () => new List(w.shelf.map((b: Tome) => b.h)),
        look: (vm, [h, x]) => { const b = tome(h, 'look'); if (typeof x !== 'string') raise('TypeError', `look() needs a word, not ${typeName(x ?? null)}`); vm.charge(LOOK); bolt(); return new List((b.pages.get(x) ?? []).slice()) },
        sew: (vm, [l]) => { const a = items(l); if (!a) return raise('TypeError', `sew() needs a list of books, not ${typeName(l ?? null)}`); const bs = [...new Set(a.map(h => tome(h, 'sew')))]; if (bs.length < 2) raise('ValueError', 'sew() needs at least two different books'); const n = bs.reduce((s, b) => s + b.size, 0); vm.charge(60 + n * 2); bolt(); const m = new Map<string, Val[]>(); for (const b of bs) for (const [k, v] of b.pages) { const o = m.get(k); if (o) for (const x of v) o.push(x); else m.set(k, v.slice()) } w.shelf = w.shelf.filter((b: Tome) => !bs.includes(b)); return shelve(m, n) },
      };
    },
    view: r => {
      const w = r.world, v: Visit | null = w.bad?.v ?? w.last, late = w.visits.slice(0, w.next).filter((x: Visit) => !x.post && !x.done).length + w.again.length, shelf: Tome[] = w.shelf.slice(-60);
      const tell = (id: number) => { const p: Post = w.posts[id - 1]; return `${id}: ${v!.words.map(x => p.tf.get(x) ?? 0).join('+')} of ${p.n}` };
      return [
        { kind: 'bars', label: v ? `${w.bad ? 'Last miss' : 'Last question'}: how many of the ${v.h.at.letters} letters have each word` : 'No question yet', v: v ? v.df : [], names: v ? v.words : [], max: v ? v.h.at.letters : 1, mark: v ? [v.df.indexOf(Math.min(...v.df))] : [] },
        { kind: 'cells', label: w.bad ? 'Your letters. Blue: the wanted one. 2+3 of 22: how often each word is in it, of all words' : 'No miss yet', v: w.bad ? [...w.bad.ids.map(tell), tell(w.bad.v.want)] : [], bad: w.bad ? w.bad.ids.map((_: number, i: number) => i) : [], mark: w.bad ? [w.bad.ids.length] : [] },
        { kind: 'bars', label: `Entries in each of the ${w.shelf.length} books. Letters not bound yet: ${w.hot.length}. Behind: ${late}`, v: shelf.map(b => b.size) },
      ];
    },
    hints: ['Each question reads every word of every letter again. After 760 letters that is more than 25,000 words for one answer. And look at the letters you gave instead of the wanted one: how long are they, and how often do they say the same word?', 'The question begins with a word. Your notes begin with a letter. What would you have to write down, when a letter comes, so that a word leads you to its letters? And one more: "the" is in hundreds of letters, "thimble" in a few. Which of the two tells you more?', 'For each word keep a list of (letter, times, length of the letter). To score a letter, add up its words, and give each word three rules. Rare words count more: use a logarithm of all letters divided by the letters with this word. The tenth "rope" adds much less than the second. And in a long letter each word counts less. Then the shelf: bind about 10 letters at a time, look in all books and in the notes that are not bound yet, and when there are many books, sew the small ones together.', `fresh = {}                       # word -> [(id, times, length)], not bound yet
...
    score = {}
    for word in visit.words:
        hits = list(fresh.get(word, []))
        for book in books():
            hits += look(book, word)
        rare = math.log(1 + visit.letters / (len(hits) + 1))
        for id, times, length in hits:
            size = length / visit.mean        # 1 for an average letter
            score[id] = score.get(id, 0) + rare * ...   # grows with times, but never above a limit
...
    if len(books()) > 10:
        small = sorted(books(), key=lambda b: b.size)[:6]
        ...`],
    card: { name: 'Inverted index, BM25 and segments', plain: 'Turn the letters inside out: from each word to the list of letters that hold it (a posting list). Score by rare words first, let repeats count less and less, and be fair to short letters. Write the index in small books that never change, and merge them in the background.', work: 'This is Lucene, and so Elasticsearch, OpenSearch and Solr. BM25 is their default score, with k1 = 1.2 (how fast repeats stop to matter) and b = 0.75 (how much length matters). The books are segments: new documents become searchable with each refresh, and a merge policy joins small segments. Simplified here: real engines also cut words down to their stem, store positions for phrases, and pack the lists very tightly.', practise: 'Index all .md or .py files of one of your projects: 60 lines, a dict of posting lists, BM25, and the best 5 files for a question. Then compare with grep', say: 'Search got slower during the day although the data hardly grew. In the evening it is fast again. What could it be, and what would you measure?', twist: 'Somebody wants a letter back, so it must not be found any more. But a bound book can never be changed. What do you write down, and when is the letter really gone? And if the letters live in 7 houses, and each house only knows its own counts, can you compare their scores?' },
    found: ['A man asks for "the one with the parrot and the medal". It takes a moment. He reads it standing, and then he sits down and reads it again.', 'Brother Ives has a question too. He remembers three words, and he has looked for that letter since before the bells were hung. It was a recipe for plum bread.'],
  },
  {
    id: 'the-seven-bells', boss: true, place: 'network', storm: .8, words: ['Right and answered', 'Old names or no answer', 'Still to come'], bad: r => r.late + r.lost,
    title: 'The seven bells', job: 'Make seven towers answer like one book', need: [1, .97, .97], sizes: ['3 towers, a quiet night', '5 towers, a cut and a storm', '7 towers, everything goes wrong'], par: 395714,
    brief: ['Each lane into the harbour belongs to one ship at a time. Captains land at any of the bell towers. Some set a new name for a lane, some ask which ship has it. All towers together must answer as if there were one single book. As soon as one captain has set a name, or was told a name, nobody who comes later may hear an older one. Two ships in one lane at night is a bad way to meet.', 'Every tower runs your file, and towers share nothing but letters. Letters are lost, late, repeated, and overtake each other. The water between the towers can be cut in two or three. A tower can stop at any moment. When it comes back, it knows only what it had carved with carve(). The captain who stood there has left. What he had asked for may be half done.', 'A tower serves one captain at a time, and the next one comes in after your reply. Captains at towers that cannot reach most of the others wait for the repair and do not blame you. A single old name loses the night.'], calls: [
      ['TOWERS', 'free', 'How many towers there are, stopped ones too. Their names are 0, 1, 2 and so on'],
      ['on_start(me)', 'you write this', 'Tower me.id begins, or begins again after a stop. me.stone is what it carved last, or None. The rest of me is empty'],
      ['on_captain(me, captain)', 'you write this', 'captain.id is new for each captain. .wants is \'set\' or \'ask\', .lane is a number, .name is the ship to set (None if he only asks)'],
      ['on_letter(me, letter)', 'you write this', 'letter.sender is a tower, letter.words is what it sent'],
      ['on_beat(me)', 'you write this', 'Every 250 ticks. A good moment to send again what may be lost'],
      ['send(me, to, words)', '1 tick', 'A letter to a tower: numbers, texts, tuples, lists, dicts, sets. Each item of a list, dict or set costs 1 tick more. A letter to yourself is allowed and never lost'],
      ['carve(me, words)', '5 ticks', 'Keep this in stone instead of what was there. Each item of a list, dict or set costs 1 tick more. me.stone shows it'],
      ['reply(me, captain, name=None)', 'free', 'The captain leaves. To one who asks, give the name, or None if nobody ever set one'],
    ],
    start: `# Every tower has its own book. A new name goes into it, and out to all the others.
def on_start(me):
    me.book = me.stone or {}

def on_captain(me, captain):
    if captain.wants == 'set':
        me.book[captain.lane] = captain.name
        carve(me, me.book)
        for tower in range(TOWERS):
            if tower != me.id:
                send(me, tower, (captain.lane, captain.name))
    reply(me, captain, me.book.get(captain.lane))

def on_letter(me, letter):
    lane, name = letter.words
    me.book[lane] = name
    carve(me, me.book)

def on_beat(me):
    pass
`,
    driver: `class Tower:\n    def __init__(self, id):\n        self.id = id\n        self.stone = None\n_seat([Tower(i) for i in range(TOWERS)])\nwhile _next():\n    pass\n`,
    unit: 'ticks of waiting at the towers', score: r => r.world.waited,
    setup(r, w) {
      const N = [3, 5, 7][w], n = [30, 180, 420][w], step = [900, 330, 260][w], g = rng(Math.floor(r.rnd() * 1e9)), names = shuffle(NAMES.slice(), r.rnd), hot = [2, 2, 3][w];
      const wd: any = r.world = { w, N, g, q: [], seq: 0, t: 0, clock: 1, of: [], names: names[Symbol.iterator](), hot, zones: new Map(), tale: new Map(), show: -1, ids: 1, armed: null, through: null, small: 0, waited: 0, old: 0, loss: [0, .08, .1][w], alone: new Map(), apart: 'Towers', self: 'me, such as me.book' };
      let t = 300; const lane = () => { const u = r.rnd(); return Math.floor(u * u * hot) }, come = (at: number, x: any = {}) => { const set = x.set ?? r.rnd() < .36; post(wd, at, 'land', { tower: x.tower ?? Math.floor(r.rnd() * N), lane: x.lane ?? lane(), set }); r.total++ };
      // The quiet lanes: a name is set, then every tower stops once, one after the other, and then somebody asks.
      const parts = ['', 'cut2 half roll cut2 half', 'cut2 half roll cut3 half cut2 roll half cut2 half'][w].split(' ').filter(Boolean), every = Math.floor(n / Math.max(1, parts.length)), len = every * step, any = () => Math.floor(r.rnd() * N); let quiet = hot;
      for (let i = 0; i < n; i++) {
        t += Math.round(step * (.4 + 1.2 * r.rnd())); come(t); if (w && r.rnd() < .14) { const l = lane(), a = any(); come(t + 3, { set: true, lane: l, tower: a }); come(t + 5, { set: true, lane: l, tower: (a + 1) % N }); come(t + 700, { set: false, lane: l }); come(t + 1300, { set: false, lane: l }) }
        const k = Math.floor(i / every), kind = parts[k]; if (!kind || i % every !== Math.floor(every / 5)) continue;
        if (kind === 'roll') { come(t, { set: true, lane: quiet }); const from = t + 4000; for (let j = 0; j < N; j++) { post(wd, from + j * 900, 'stop', { i: j }); post(wd, from + j * 900 + 500, 'back', { i: j }) } for (let j = 0; j < 3; j++) come(from + N * 900 + 1500 + j * 700, { set: false, lane: quiet }); quiet++ }
        // A tower stops in the middle of setting a name: one other tower has the new name, and nobody else.
        else if (kind === 'half') { const a = any(); come(t, { set: true, lane: quiet }); post(wd, t + 2500, 'arm', { i: a }); come(t + 2510, { set: true, lane: quiet, tower: a }); for (let j = 0; j < 8; j++) come(t + 4200 + j * 650, { set: false, lane: quiet, tower: (a + 1 + j % (N - 1)) % N }); post(wd, t + 4200 + 8 * 650 + 1500, 'back', { i: a }); quiet++ }
        else { post(wd, t, 'cut', { parts: +kind[3] }); const end = t + Math.round(len * .5), l = lane(); post(wd, end, 'mend'); come(end + 60, { set: true, lane: l, tower: -1 }); for (let j = 0; j < 3; j++) come(end + 1200 + j * 600, { set: false, lane: l }) }
      }
      r.dawn = 2e7;
    },
    consts: r => ({ TOWERS: r.world.N }),
    api: r => {
      const w = r.world, g: () => number = w.g, fn = (f: string, a: Val[]) => { const x = r.vm.g.get(f); if (x === undefined) raise('NameError', `the towers look for a function called ${f}, but your file does not have one`); return call(r, x, f, a) };
      const who = (me: Val, f: string): Bell => w.of.find((o: Bell) => o.me === me) ?? raise('TypeError', `${f}() needs the tower itself first: ${f}(me, ...)`);
      const near = (a: Bell, b: Bell) => a.up && b.up && a.side === b.side, most = (o: Bell) => w.of.filter((x: Bell) => near(o, x)).length > w.N / 2;
      const zones = (lane: number): Map<string | null, Zone> => { let m = w.zones.get(lane); if (!m) { m = new Map([[null, { name: null, first: 0, last: -1, firstOp: null, begun: -1 }]]); w.zones.set(lane, m); w.tale.set(lane, []) } return m };
      const start = (o: Bell) => { const id = o.me.d.get('id'); o.me.d.clear(); o.me.d.set('id', id); o.me.d.set('stone', paper(null, o.stone)); o.up = true; fn('on_start', [o.me]) };
      const enter = (o: Bell) => {
        while (o.up && !o.op && o.line.length) {
          const c = o.line.shift()!, i = w.of.indexOf(o), op: Op = { id: w.ids++, lane: c.lane, set: c.set, name: c.name, from: w.clock++, to: Infinity, at: r.vm.now, due: w.t + WAIT, h: null as any, tower: i }; op.h = new Host('captain', { id: op.id, wants: c.set ? 'set' : 'ask', lane: c.lane, name: c.set ? c.name : null }); o.op = op;
          const z = zones(c.lane); if (c.set) z.set(c.name, { name: c.name, first: Infinity, last: op.from, firstOp: null, begun: op.from }); post(w, op.due, 'due', { op }); r.emit('knock'); fn('on_captain', [o.me, op.h]);
        }
      };
      const stop = (o: Bell) => { o.up = false; if (w.armed === o) w.armed = null; r.emit('dark', { road: w.of.indexOf(o) * 5 }); if (o.op) { w.waited += r.vm.now - o.op.at; o.op = null; r.total-- } };
      const on: Record<string, (e: any) => void> = {
        land: e => { const o: Bell = w.of[e.tower < 0 ? w.small : e.tower]; o.line.push({ at: w.t, lane: e.lane, set: e.set, name: w.names.next().value }); enter(o) },
        come: e => { const a: Bell = w.of[e.a], b: Bell = w.of[e.b]; if (!b.up || (e.a !== e.b && a.side !== b.side)) return; fn('on_letter', [b.me, new Host('letter', { sender: e.a, words: paper(null, e.v) })]); enter(b) },
        beat: () => { for (const o of w.of) { if (o.op && !most(o)) o.op.due = w.t + WAIT; if (o.up) { fn('on_beat', [o.me]); enter(o) } } post(w, w.t + TICK, 'beat') },
        due: e => { const op: Op = e.op, o: Bell = w.of[op.tower]; if (o.op !== op) return; if (w.t < op.due) return post(w, op.due, 'due', { op }); o.op = null; r.late++; w.waited += r.vm.now - op.at; blameAt(r, lineOf(r, 'on_captain'), `${PIER(op)} wanted to ${op.set ? 'set a name' : 'ask'} for lane ${op.lane} and got no answer for ${WAIT} ticks`); r.emit('send', { road: op.tower * 5, late: true }); enter(o) },
        stop: e => { const o: Bell = w.of[e.i]; if (o.up && w.of.filter((x: Bell) => x.up).length - 1 > w.N / 2) stop(o) },
        arm: e => { w.armed = w.of[e.i]; w.through = null },
        halt: e => { const o: Bell = w.of[e.i]; if (o.up) stop(o) },
        back: e => { const o: Bell = w.of[e.i]; if (o.up) return; r.emit('light', { road: e.i * 5 }); start(o); enter(o) },
        cut: e => { const mix = shuffle(w.of.map((_: any, i: number) => i), g), small = Math.floor((w.N - 1) / 2); r.emit('strike'); mix.forEach((i: number, j: number) => { w.of[i].side = e.parts === 3 ? j % 3 : j < small ? 1 : 0; if (w.of[i].side) { w.small = i; r.emit('dark', { road: i * 5 }) } }) },
        mend: () => w.of.forEach((o: Bell, i: number) => { if (o.side) r.emit('light', { road: i * 5 }); o.side = 0 }),
      };
      return {
        _seat: (_v, [l]) => { w.of = l.a.map((me: Inst): Bell => ({ me, up: true, side: 0, stone: null, line: [], op: null, old: false })); share(r); for (const o of w.of) start(o); post(w, TICK, 'beat'); return null },
        _next: () => next(r, on),
        send: (vm, [me, t, x]) => {
          const o = who(me, 'send'), b = int(t, 'to', 0, w.N - 1), a = w.of.indexOf(o); r.spend(1); const v = paper(vm, x); if (w.armed === o && o.op?.set && holds(v, o.op.name!)) { if (w.through === null) { w.through = -1; post(w, w.t + 130, 'halt', { i: a }) } if (a !== b) { if (w.through < 0 && o.side === w.of[b].side && w.of[b].up) { w.through = b; post(w, w.t + 30, 'come', { a, b, v }) } return null } } if (a === b) { post(w, w.t + 1, 'come', { a, b, v }); return null }
          const u = g(), lag = 20 + Math.floor(g() * 100) + (w.w && g() < .1 ? Math.floor(g() * 1500) : 0), again = w.w > 0 && g() < .1; if (o.side !== w.of[b].side || u < w.loss) return null; post(w, w.t + lag, 'come', { a, b, v }); if (again) post(w, w.t + lag + 100 + Math.floor(g() * 1500), 'come', { a, b, v }); return null;
        },
        carve: (vm, [me, x]) => { const o = who(me, 'carve'); r.spend(5); o.stone = paper(vm, x); o.me.d.set('stone', paper(null, o.stone)); return null },
        reply: (vm, [me, h, name]) => {
          const o = who(me, 'reply'), op = o.op; if (!(h instanceof Host) || h.kind !== 'captain') raise('TypeError', `reply() needs the captain: reply(me, captain, name), not ${typeName(h ?? null)}`); if (!op || op.h !== h) return null;
          o.op = null; w.waited += vm.now - op.at; op.to = w.clock++; const zs = zones(op.lane), said = op.set ? op.name : name ?? null, tale = w.tale.get(op.lane), z = zs.get(said), road = op.tower * 5; let why = '';
          if (!z) why = `${PIER(op)} asked for lane ${op.lane} and was told ${short(vm, said)}, but nobody ever set that`;
          else { const u = older(zs, z, op.from, op.to); if (u) why = `${PIER(op)} was told ${said === null ? 'that lane ' + op.lane + ' is free' : `'${said}' for lane ${op.lane}`}. But before he came, ${u.firstOp ? `${PIER(u.firstOp)} had already ${u.firstOp.set ? 'set' : 'been told'} the newer '${u.name}'` : 'a newer name was known'}` }
          tale.push({ name: said === null ? 'free' : typeof said === 'string' ? said : short(vm, said, 9), set: op.set, bad: !!why }); if (tale.length > 200) tale.splice(0, 100); o.old = !!why;
          if (why) { w.old++; w.show = op.lane; w.showAt = tale.length; r.lost++; r.blame(why); r.emit('crash'); r.emit('lost', { road }) } else { if (op.to < z!.first) { z!.first = op.to; z!.firstOp = op } z!.last = Math.max(z!.last, op.from); if (w.show < 0) w.lane = op.lane; r.good++; r.emit('send', { road, late: false }) } return null;
        },
      };
    },
    judge: r => r.world.old ? `${r.world.old} captain${r.world.old === 1 ? ' was' : 's were'} told an old name` : '',
    view: r => {
      const w = r.world, N = w.N; if (!w.of.length) return []; const K = 1 + Math.max(...w.of.map((o: Bell) => o.side)), mid = K === 1 ? [[.5, .5]] : K === 2 ? [[.27, .5], [.78, .5]] : [[.2, .72], [.8, .72], [.5, .2]], seat = Array(4).fill(0), at: number[][] = w.of.map((o: Bell) => { const n = w.of.filter((x: Bell) => x.side === o.side).length, a = 6.283 * seat[o.side]++ / n - 1.57, k = n === 1 ? 0 : K === 1 ? .4 : .17; return [mid[o.side][0] + k * Math.cos(a), mid[o.side][1] + k * Math.sin(a)] });
      const alive = w.of.map((o: Bell) => w.of.filter((x: Bell) => x.up && o.up && x.side === o.side).length > N / 2), edges = w.of.flatMap((a: Bell, i: number) => w.of.flatMap((b: Bell, j: number) => j > i && a.up && b.up && a.side === b.side ? [{ a: i, b: j, s: (alive[i] ? 4 : 0) as 4 }] : []));
      const l = w.show >= 0 ? w.show : w.lane ?? 0, tale: any[] = (w.tale.get(l) ?? []).slice(-16), wait = w.of.map((o: Bell) => o.line.length + (o.op ? 1 : 0));
      return [
        { kind: 'graph', label: 'Towers. Blue: can reach most of the towers. Red: gave an old name last time', nodes: w.of.map((o: Bell, i: number) => ({ x: at[i][0], y: at[i][1], name: o.up ? String(i) : i + ' out', s: (!o.up ? 0 : o.old ? 3 : alive[i] ? 4 : 1) as 0 })), edges },
        { kind: 'cells', label: `Lane ${l}: every name given or told, in order. Blue: a captain set it. Red: an old one came back`, v: tale.map(x => x.name.slice(0, 9)), mark: tale.flatMap((x, i) => x.set && !x.bad ? [i] : []), bad: tale.flatMap((x, i) => x.bad ? [i] : []) },
        { kind: 'bars', label: 'Captains waiting at each tower. Red: stopped or cut off from most', v: wait, names: wait.map((_: number, i: number) => 'tower ' + i), max: Math.max(5, ...wait), bad: alive.flatMap((x: boolean, i: number) => x ? [] : [i]) },
      ];
    },
    hints: ['Find the first red name on the board and read the reason. Which tower knew the newer name, and what stood between the two towers? One tower alone can never know that its book is new.', 'Any two groups that each hold more than half of the towers share at least one tower. Use that twice: once when a name is set, and once when somebody asks. But which of two names is the newer one, if letters overtake each other and two captains set a name at the same moment?', 'Every name carries a number, and the tower that gave the number: (7, tower 2) is newer than (7, tower 1). Setting has two rounds. First ask for the numbers and wait for most towers, then send the name with a higher number to all, and wait for most again. Asking also has two rounds, and that is the trap. You found the newest name, but perhaps only one tower has it, because its captain is not finished yet, or his tower stopped. Before you say it aloud, make sure that most towers have it.', `MOST = TOWERS // 2 + 1
NONE = ((0, 0), None)          # version, name

def on_captain(me, captain):
    # round 1: ('look', captain.id, captain.lane) to all towers

def on_letter(me, letter):
    # 'look':  send back me.book.get(lane, NONE)
    # 'have':  remember it under letter.sender, a repeated letter must not count twice.
    #          Most towers? Take the newest. If he sets, make a newer version.
    #          Then round 2: ('keep', ...) to all, for 'set' and for 'ask'
    # 'keep':  only if it is newer than mine. Carve it before you say yes
    # 'kept':  most towers? reply(me, ...)

def on_beat(me):
    # send the round again to every tower that has not answered`],
    card: { name: 'A linearisable register with majorities (the ABD algorithm)', plain: 'Write to a majority and read from a majority, with versions that can be compared. Before a reader answers, it writes what it found back to a majority. Then every read and write seems to happen at one single moment, and no answer ever goes back in time.', work: 'Attiya, Bar-Noy and Dolev described it in 1990. Cassandra with QUORUM reads and writes does nearly this, with read repair as the second round, but it takes versions from clocks, so a wrong clock can lose a write. The judge tonight used the idea behind the tests of Jepsen: write down when each call began and ended, and look for one order that explains all answers. When there is none, the store was wrong. No leader was needed, but only because a name simply replaces the old one.', practise: 'Read the first pages of "Linearizability versus Serializability" by Peter Bailis. Then write a checker for ten calls on one value by trying every order', say: 'Reads and writes both use a quorum. Give an example where two readers, one after the other, still see the new value first and then the old one. How do you prevent it?', twist: 'A captain wants the lane only if it is free. Read and then set is not enough: two captains can both read "free". That needs real agreement on an order, such as Raft or Paxos. Why can a majority alone not do it? And when can a reader safely skip the second round?' },
    found: ['Seven towers, one after another, ring the same hour. Nobody in Lowmere has heard that in years. People come to their windows and count, and at seven they are all still counting the same number.', '"The bell in the third tower is cracked," says Brother Ives. "So I let the others decide. That is all it ever was."', 'The Far Light blinks between two clouds, and tonight you catch a piece of it. The eighth word is TOO.'],
  },
];
