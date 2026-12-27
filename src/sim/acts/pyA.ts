import { Bound, Cls, Deque, Dict, DONE, EXC, Fn, Gen, Inst, Iter, List, Native, PSet, PyErr, raise, Tuple, typeName, type Val, type VM } from '../../lang/vm.ts';
import { compile } from '../../lang/compile.ts';
import { rng, type Letter, type Night, type Panel, type Run } from '../run.ts';
import { VILLAGES, shuffle, gap, int, py, method, Flt, Host, W } from '../kit.ts';

// ---- shared by the nights where Pim works with what the player wrote ----
const works = (x: Val) => x instanceof Fn || x instanceof Native || x instanceof Bound || x instanceof Cls || (x instanceof Inst && x.c.get('__call__') !== undefined);
/** Says clearly that a function or class is missing, instead of a NameError from code the player cannot see. */
const expects = (r: Run, ...sig: string[]) => { for (const s of sig) if (!works(r.vm.g.get(s.split('(')[0]))) raise('NameError', `Pim looks for ${s} in your file and cannot find it`) };
/** Picks up the oldest thing in the tray, sleeping until there is one. null when nothing more will come. */
const nextUp = (r: Run): Letter | null => { r.sync(); if (!r.tray.length) { if (r.nextL >= r.L.length) return null; const d = r.L[r.nextL].at - r.vm.now; r.waited += d; r.vm.sleep(d); r.sync() } const l = r.tray.shift()!; l.state = 'hand'; return l };
/** Each thing counts once, also when a program finds the hidden calls and repeats them. */
const right = (r: Run, l: Letter) => { if (l.state === 'hand') r.deliver(l, l.road) };
const wrong = (r: Run, l: Letter, why: string) => { if (l.state !== 'hand') return; l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) };
/** The items of a list or tuple, or nothing. */
const items = (x: Val): Val[] => x instanceof List || x instanceof Tuple ? x.a : [];
/** Any value in a few letters. It never looks inside a collection, which could be huge or hold itself. */
const brief = (x: Val): string => x === null || x === undefined ? 'None' : x === true ? 'True' : x === false ? 'False' : typeof x === 'string' ? x.slice(0, 30) : typeof x === 'number' ? String(x) : x instanceof Flt ? String(x.f) : x instanceof Host ? x.at.name ?? 'a ' + x.kind : `a ${typeName(x)}`;
const road = (r: Run) => Math.floor(r.rnd() * 40);

// ---- a-little-at-a-time: the bench knows what the program still holds ----
/** Counts the items in every list, dict, set, deque and long tuple the program can still reach, the way a memory profiler walks the heap. Stops counting soon after `cap`. */
const weigh = (vm: VM, roots: Val[], from: WeakMap<object, Val>, cap: number): number => {
  let n = 0; const seen = new Set<any>(), q: Val[] = [...roots, ...vm.g.values(), ...vm.fr]; const lib = (vm as any).mods.get('lib'); if (lib) q.push(...lib.g.values());
  while (q.length && n <= cap) {
    const x = q.pop(); if (typeof x !== 'object' || x === null || seen.has(x)) continue; seen.add(x);
    if (x instanceof List || x instanceof Deque) { n += x.a.length; if (n <= cap) q.push(...x.a) } else if (x instanceof Tuple) { if (x.a.length > 8) n += x.a.length; if (n <= cap) q.push(...x.a) }
    else if (x instanceof Dict) { n += x.m.size; if (n <= cap) for (const e of x.m.values()) q.push(e[0], e[1]) } else if (x instanceof PSet) { n += x.m.size; if (n <= cap) q.push(...x.m.values()) }
    else if (x instanceof Inst) q.push(...x.d.values()); else if (x instanceof Cls) { if (!x.sys) q.push(...x.d.values()) } else if (x instanceof Bound) q.push(x.self, x.f); else if (x instanceof Gen) { if (!x.done) q.push(x.fr) }
    else if (x instanceof Fn) q.push(x.env, ...x.defs); else if (x instanceof Iter) q.push(x.g, from.get(x)); else if (x.st && x.env) q.push(...x.st, x.env); else if (Array.isArray(x.v) && 'up' in x) q.push(...x.v, x.up);
  }
  return n;
};
/** Lets the bench see two things that a walk cannot reach: the list behind a plain iterator, and a list that a builtin such as sorted() is still filling. sum(), min() and max() keep nothing, in the game as in Python. */
const watch = (r: Run, vm: VM) => {
  const w = r.world, o = vm as any, iter = o.iter, list = o.list, native = o.native; let light = 0; w.from = new WeakMap(); w.filling = [];
  o.native = (f: Native, a: Val[], kw: any) => { const q = f.pure && /^(sum|min|max)$/.test(f.name) ? 1 : 0; light += q; try { return native.call(vm, f, a, kw) } finally { light -= q } };
  o.iter = (v: Val) => { const it = iter.call(vm, v); if (it !== v && !(v instanceof Gen)) w.from.set(it, v); return it };
  o.list = (v: Val) => { if (light || !(v instanceof Iter || v instanceof Gen || v instanceof Inst)) return list.call(vm, v); const a = new List([]); w.filling.push(a); try { const it = vm.iter(v); a.a = list.call(vm, new Iter(() => { const x = it.nx(); if (typeof x !== 'symbol') a.a.push(x); return x })); return a.a } finally { w.filling.splice(w.filling.indexOf(a), 1) } };
};
type Roll = { name: string; beat: number; len: number; seed: number; k: number; K: number; at: number; read: number; rnd: () => number; host: Host; ended: boolean };
/** The next beat of a roll. All times of roll k leave k when divided by K, so two rolls never share a time. */
const beat = (x: Roll): number | null => { if (x.read >= x.len) return null; const late = x.read > 0 && x.rnd() < .05; x.at += (x.read ? x.beat : Math.floor(x.rnd() * x.beat / x.K) * x.K + x.k) + (late ? x.K * (1 + Math.floor(x.rnd() * 12)) : 0); x.read++; return x.at };

// ---- own-rules ----
/** Python also loops over an object that has only __getitem__: it asks for 0, 1, 2 until IndexError. The game's language does not do that yet. */
const indexed = (vm: VM) => { const o = vm as any, iter = o.iter; o.iter = (v: Val) => { const m = v instanceof Inst && v.c.get('__iter__') === undefined ? v.c.get('__getitem__') : undefined; if (m === undefined) return iter.call(vm, v); let i = 0, end = false; return new Iter(() => { if (end) return DONE; try { return vm.call(m, [v, i++]) } catch (e) { if (e instanceof PyErr && e.v.c.mro.includes(EXC.IndexError)) { end = true; return DONE } throw e } }) } };

// ---- wrapped ----
const TOOLS = 'spring gear bell pin wheel dial key lever plate screw cog hand lens strap hook chain crank drum latch rod'.split(' ');

// ---- two-jobs: what a clock on the bench does. Pim's own hands, so the player never sees this code ----
const JOBS = `
def glue(n, waits):
    for t in waits:
        _touch(n)
        _woke(n, (yield _ask(n, 'pause', t)))
    _touch(n)
    return _sum(n)
def fit(n, names):
    for name in names:
        _touch(n)
        try:
            part = yield _ask(n, 'part', name)
        except TimeoutError:
            _told(n)
            part = yield _ask(n, 'part', 'spare ' + name)
        _woke(n, part)
    _touch(n)
    return _sum(n)
def pair(n, other, t):
    _touch(n)
    _woke(n, (yield _ask(n, 'pause', t)))
    _touch(n)
    _woke(n, (yield _ask(n, 'job', other)))
    _touch(n)
    return _sum(n)
def rust(n, t):
    _touch(n)
    _woke(n, (yield _ask(n, 'pause', t)))
    _touch(n)
    raise ValueError('this one is rust all the way through')
`;

export const pyA: Night[] = [
  {
    id: 'a-little-at-a-time', title: 'A little at a time', job: 'Tell Pim about every late beat, one by one', need: [1, .9, .98], sizes: ['3 customers, 2 short rolls each', '6 customers, 5 rolls each', '12 customers, 12 rolls each, some without an end'], par: 193198,
    brief: ['Far past the ridge there is a shop with four hundred clocks and one clockmaker. Pim Vesper laughs a lot and hears everything. Each clock in the region prints a paper roll with one number for every beat. A healthy clock beats every roll.beat ticks. When a beat comes later than that, the clock is ill.', 'Write late_beats(rolls). Pim loops over what you give back: every late beat of all these rolls, earliest first, as a pair (time, roll.name). Pim takes one, works on it, asks for the next, and stops when it is enough. Pim serves several customers in turn, one late beat each, and nobody likes to wait.', 'Some clocks are still running, and their paper has no end tonight. They beat late now and then, all night long. And be careful with the bench. It holds BENCH things. A thing is one item in a list, dict, set or deque that your program still keeps. Put more on it and it gives way.'],
    calls: [['late_beats(rolls)', 'you write this', 'Give Pim something to loop over: (time, name) of each late beat, earliest first'], ['roll.read()', 'part of a roll, 10 ticks', 'The time of the next beat on this roll, or None at the end of the paper'], ['roll.beat', 'part of a roll, free', 'Ticks between two beats when the clock is healthy'], ['roll.name', 'part of a roll, free', 'The village the clock belongs to'], ['BENCH', 'free', 'How many things the bench can hold']],
    start: `def late_beats(rolls):
    late = []
    for roll in rolls:
        beats = []
        time = roll.read()
        while time is not None:
            beats.append(time)
            time = roll.read()
        for before, now in zip(beats, beats[1:]):
            if now - before > roll.beat:
                late.append((now, roll.name))
    late.sort()
    return late
`,
    driver: `_see()
while _go():
    if _new():
        _open(late_beats(_rolls()))
    _hear(next(_beats(), None))
`,
    setup(r, w) {
      const K = [2, 5, 12][w], n = [3, 6, 12][w], len = [40, 200, 4000][w], want = [Infinity, 60, 60][w], customers = [];
      for (let i = 0; i < n; i++) {
        const names = shuffle(VILLAGES.slice(), r.rnd), rolls: Roll[] = [];
        for (let k = 0; k < K; k++) { const x: any = { name: names[k], beat: (4 + Math.floor(r.rnd() * 5)) * K, len: w === 2 && k % 4 === 1 ? Infinity : Math.round(len * (.7 + r.rnd() * .6)), seed: Math.floor(r.rnd() * 1e9), k, K, at: 0, read: 0, ended: false }; x.rnd = rng(x.seed); rolls.push(x) }
        // What Pim should hear: each roll's late beats, merged. At most `want` from any one roll can matter.
        const all: [number, string][] = []; for (const x of rolls) { const y = { ...x, rnd: rng(x.seed) }; let last = 0, got = 0; for (let t = beat(y); t !== null && got < want; t = beat(y)) { if (y.read > 1 && t - last > x.beat) { all.push([t, x.name]); got++ } last = t } }
        all.sort((a, b) => a[0] - b[0]); const hear: ([number, string] | null)[] = all.slice(0, want); if (all.length < want) hear.push(null); customers.push({ rolls, hear, j: 0, opened: -1, it: null });
      }
      Object.assign(r.world, { customers, seats: [1, 3, 4][w], open: [], next: 0, turn: 0, cur: null, fresh: false, warm: [2500, 3500, 10000][w], per: [450, 1700, 2900][w], cap: 500, held: [] as number[], top: 0, reads: 0, heard: [] as [string, boolean, boolean][], from: null, filling: [] });
      r.total = customers.reduce((s, c) => s + c.hear.length, 0); r.dawn = Math.round(r.total * [450, 570, 730][w] + [2500, 4000, 6000][w]);
    },
    consts: () => ({ BENCH: 500 }),
    api: r => {
      const w = r.world, bench = (vm: VM) => { const n = weigh(vm, [...w.customers.map((c: any) => c.it), ...w.filling], w.from, w.cap); w.top = Math.max(w.top, n); if (n > w.cap) { w.held.push(w.cap); if (w.held.length > 80) w.held.shift(); r.blame(`the bench gave way: it can hold ${w.cap} things and you put more on it`); r.emit('crash'); raise('MemoryError', `the bench gave way. It holds ${w.cap} things, and your program was still keeping more than that`) } return n };
      return {
        _see: vm => { expects(r, 'late_beats(rolls)'); watch(r, vm); return null },
        _go: () => { if (w.open.length < w.seats && w.next < w.customers.length) { w.cur = w.customers[w.next++]; w.open.push(w.cur); w.turn = 0; w.fresh = true; return true } if (!w.open.length) return false; w.cur = w.open[w.turn++ % w.open.length]; w.fresh = false; return true },
        _new: () => w.fresh,
        _rolls: vm => { w.cur.opened = vm.now; return new List(w.cur.rolls.map((x: Roll) => x.host = new Host('roll', { name: x.name, beat: x.beat, read: method('read()', () => { r.spend(10); if ((w.reads++ & 7) === 0) bench(vm); return beat(x) }) }))) },
        _open: (vm, [x]) => { if (x === null) raise('TypeError', 'late_beats() gave Pim None. It must give something Pim can loop over'); if (!(x instanceof Iter || x instanceof Gen || x instanceof List || x instanceof Tuple || x instanceof Deque || x instanceof Inst)) raise('TypeError', `late_beats() must give Pim something to loop over, one late beat at a time, not ${typeName(x)}`); w.cur.it = x instanceof Gen ? x : vm.iter(x); return null },
        _beats: () => w.cur.it,
        _hear: (vm, [x]) => {
          r.spend(5); const c = w.cur, want = c.hear[c.j], v = items(x), due = c.opened + w.warm + (c.j + 1) * w.per, ok = want === null ? x === null : v.length === 2 && v[0] === want[0] && v[1] === want[1], say = (q: any) => q ? `${brief(q[1])} at ${brief(q[0])}` : 'nothing more'; c.j++;
          w.heard.push([x === null ? 'end' : v.length === 2 ? `${brief(v[1]).slice(0, 8)} ${brief(v[0])}` : '?', ok, vm.now > due]); if (w.heard.length > 12) w.heard.shift(); w.held.push(bench(vm)); if (w.held.length > 80) w.held.shift();
          if (!ok) { r.lost++; r.blame(`Pim heard ${x === null ? 'nothing more' : v.length === 2 ? say(v) : brief(x)}, but the next late beat was ${say(want)}`); r.emit('lost', { road: c.j % 40 }) } else if (vm.now > due) { r.late++; r.blame(`Pim waited ${vm.now - due} ticks too long for a late beat`); r.emit('send', { road: c.j % 40, late: true }) } else { r.good++; r.emit('send', { road: c.j % 40, late: false }) }
          if (c.j >= c.hear.length) { c.it = null; w.open.splice(w.open.indexOf(c), 1) } return null;
        },
      };
    },
    view: r => { const w = r.world, c = w.cur; return [{ kind: 'line', label: `Things your program keeps on the bench. It holds ${w.cap}`, v: w.held.slice(), max: w.cap * 1.1, limit: w.cap }, { kind: 'bars', label: c ? `Beats read from each roll of customer ${w.customers.indexOf(c) + 1}. Pim has heard ${c.j} late beats of these rolls so far` : 'Beats read from each roll of a customer', v: c ? c.rolls.map((x: Roll) => x.read) : [], names: c ? c.rolls.map((x: Roll) => x.name) : [] }, { kind: 'cells', label: 'The last late beats Pim heard. Red: not the next one in time. Grey: right, but Pim waited too long for it', v: w.heard.slice(-8).map((x: any) => x[0]), bad: w.heard.slice(-8).flatMap((x: any, i: number) => x[1] ? [] : [i]), dim: w.heard.slice(-8).flatMap((x: any, i: number) => x[1] && x[2] ? [i] : []) }] },
    hints: ['Look at the bench. Every beat of a roll lies on it before Pim hears the first word. For how long do you really need one beat?', 'To see that a beat is late you need two numbers: this beat and the one before. To know which late beat is the earliest you need only the next late beat of each roll. What is the least you can keep?', 'Python has functions that stop in the middle, hand over one value, and go on from the same line when somebody asks again. The word is yield. Such a function keeps its own variables while it waits, so every roll can have its own reader, and next(reader, None) asks it for one more.', 'def late_in(roll):\n    before = roll.read()\n    while before is not None:\n        ...            # read one more, yield it if it is late\n\ndef late_beats(rolls):\n    # ask each reader for its first late beat\n    # again and again:\n    #     yield the earliest one you hold\n    #     ask only that reader for its next one'],
    card: { name: 'Generators and lazy pipelines', plain: 'A function with yield makes values only when somebody asks. Long data flows through your program one item at a time, and nothing is made that nobody wants.', work: 'Reading a log file line by line, rows from a database cursor, pages of an API, streaming answers from a web server or an AI model. heapq.merge in the standard library does what you did tonight with the rolls. It works in this game too, now that you know what is inside it. The bench counts items; a real computer counts bytes.', practise: 'LeetCode 23 Merge k Sorted Lists, 284 Peeking Iterator. Then read a very large file in real Python twice, with a list and with a generator, and compare tracemalloc.get_traced_memory()', say: 'You loop over the same generator twice. What does the second loop see, and why?', twist: 'One clock stays healthy for ever, so next() on its reader never comes back. What would you change in the deal between Pim and you?' }, found: ['Pim listens to the last clock, nods, and laughs until the small bells on the wall start to ring too.', 'In the dust on the inside of an old clock case, somebody has scratched a small lamp with two flames. The clock is the only one in the shop that was never ill. "Not my work," says Pim.'],
  },
  {
    id: 'the-shared-page', title: 'The shared page', job: 'Keep one clerk\'s note out of everybody\'s book', need: [1, .98, .98], sizes: ['4 rows a book, everyone alone', '12 rows a book, 260 small jobs', '24 rows a book, 2,600 small jobs'], par: 42009,
    brief: ['Pim keeps the settings of all clocks in books. A book is a list of rows, and a row is a list of numbers. This morning one clerk changed one number, and it changed in every book in the shop.', 'Four small functions do all the work, and they are in your file. blank(rows, cols) makes a book full of zeros. open_book(book) gives a clerk a new book that says the same as this one. write(book, row, col, number) changes one number in this book and in no other. sign(name) starts a new page for visitors with one name on it, sign(name, page) adds a name to that page, and both give the page back.', 'Pim reads rows aloud all evening. Each row must say what was written in that book, and nothing else. The books grow, and there is always somebody in the queue.'],
    calls: [['blank(rows, cols)', 'you write this', 'A new book: a list of rows, each a list of zeros'], ['open_book(book)', 'you write this', 'A new book that says the same as this one'], ['write(book, row, col, number)', 'you write this', 'Change one number in this book only'], ['sign(name, [page])', 'you write this', 'Add a name to the page, or start a new page. Give the page back']],
    start: `# A book is a list of rows. A row is a list of numbers.

def blank(rows, cols):
    return [[0] * cols] * rows

def open_book(book):
    return book

def write(book, row, col, number):
    book[row][col] = number

def sign(name, page=[]):
    page.append(name)
    return page
`,
    driver: `_see()
while _go():
    _k = _kind()
    if _k == 'blank':
        _keep(blank(_a(), _b()))
    elif _k == 'open':
        _keep(open_book(_book()))
    elif _k == 'write':
        write(_book(), _a(), _b(), _c())
        _wrote()
    elif _k == 'read':
        _read()
    elif _k == 'sign':
        _signed(sign(_a()))
    else:
        _signed(sign(_a(), _page()))
`,
    setup(r, w) {
      const R = [4, 12, 24][w], C = [4, 12, 24][w], g = [120, 34, 40][w], n = [16, 260, 2600][w], books: any[] = [], pages: any[] = [], num = () => 1 + Math.floor(r.rnd() * 9), pick = (k: number) => Math.floor(r.rnd() * k);
      // The hidden truth: `want` is what each book must say. `rows` are the player's own lists.
      const add = (want: number[][], from: number, rows: any = null) => { books.push({ want, from, rows, name: String.fromCharCode(65 + books.length % 26) + (books.length > 25 ? Math.floor(books.length / 26) : ''), last: -1 }); return books.length - 1 };
      for (let i = 0; i < [2, 3, 6][w]; i++) { const m = Array.from({ length: R }, () => Array.from({ length: C }, num)); add(m, -1, py(m)) } const masters = books.length;
      const E: any[] = [], put = (k: string, x: any) => E.push({ k, ...x }), sim: number[][][] = books.map(b => b.want.map((q: number[]) => q.slice())), last: number[] = [], kin: number[] = books.map((_, i) => i);
      const open = (from: number) => { put('open', { from, to: sim.length }); sim.push(sim[from].map(q => q.slice())); kin.push(kin[from]) }, blank = () => { put('blank', { a: R, b: C, to: sim.length }); sim.push(Array.from({ length: R }, () => new Array(C).fill(0))); kin.push(sim.length - 1) };
      const write = (b: number, a = pick(R)) => { const x = { book: b, a, b: pick(C), c: num() + 10 }; sim[b][x.a][x.b] = x.c; last[kin[b]] = x.a; put('write', x) }, read = (b: number, a: number) => put('read', { book: b, a });
      let signs = 0; const sign = (p = -1) => put(p < 0 ? 'sign' : 'more', { a: shuffle(VILLAGES.slice(0, 30), r.rnd)[0] + ' ' + (E.length + 1), page: p < 0 ? signs++ : p });
      if (!w) { open(0); write(2, 1); read(2, 1); sign(); open(1); write(3, 2); write(3, 0); read(3, 2); sign(0); blank(); write(4, 3); read(4, 3); sign(0); write(2, 0); read(2, 1); read(3, 0) }
      else while (E.length < n) {
        const u = r.rnd(), young = () => Math.max(0, sim.length - 1 - pick(14));
        if (u < .16) open(r.rnd() < .7 ? pick(masters) : young()); else if (u < .2) blank(); else if (u < .5) write(r.rnd() < .12 ? pick(masters) : young());
        else if (u < .9) { const b = r.rnd() < .15 ? pick(masters) : young(); read(b, r.rnd() < .75 ? last[kin[b]] ?? pick(R) : pick(R)) } else sign(signs && r.rnd() < .6 ? Math.max(0, signs - 1 - pick(4)) : -1);
      }
      let t = 0; for (const e of E) { const l = r.letter(t, t + [3000, 1500, 2500][w], road(r), {}, 'note'); (l as any).e = e; t += 1 + gap(r, g) }
      Object.assign(r.world, { R, C, books, pages, cur: null, e: null, say: null, fault: null, t0: 0, paid: { blank: 0, open: 0, write: 0, sign: 0 } }); r.dawn = Math.round(t * 1.15) + 1500;
    },
    api: r => {
      const w = r.world, e = () => w.e, ok = () => { right(r, w.cur); return null }, rowOf = (b: any, i: number) => b.rows instanceof List && (b.rows.a[i] instanceof List || b.rows.a[i] instanceof Tuple) ? b.rows.a[i].a as Val[] : raise('TypeError', `row ${i} of book ${b.name} is not a list any more`);
      const shape = (x: Val, f: string) => { if (!(x instanceof List)) raise('TypeError', `${f}() must give Pim a book, which is a list of rows, not ${typeName(x)}`); if (x.a.length !== w.R || !x.a.every((q: Val) => (q instanceof List || q instanceof Tuple) && q.a.length === w.C)) raise('ValueError', `${f}() must give Pim a book of ${w.R} rows with ${w.C} numbers in each`); return x };
      const paid = (k: string) => { w.paid[k] += r.vm.now - w.t0 }, page = (b: any, i: number, how: string): Panel => { const a = rowOf(b, i).slice(0, 40), t = b.want[i]; return { kind: 'cells', label: `Book ${b.name}, row ${i}, ${how}. Red: nobody wrote that there`, v: a.map(brief), bad: a.flatMap((x: Val, k: number) => x === t[k] ? [] : [k]) } };
      return {
        _see: () => { expects(r, 'blank(rows, cols)', 'open_book(book)', 'write(book, row, col, number)', 'sign(name, page)'); return null },
        _go: () => { const l = nextUp(r); if (!l) return false; r.spend(1); w.cur = l; w.e = (l as any).e; w.t0 = r.vm.now; return true },
        _kind: () => e().k, _a: () => e().a, _b: () => e().b, _c: () => e().c, _book: () => w.books[e().k === 'open' ? e().from : e().book].rows, _page: () => w.pages[e().page].list,
        _keep: (_v, [x]) => { const o = e(), k = o.k === 'open'; paid(k ? 'open' : 'blank'); const src = k ? w.books[o.from].want : Array.from({ length: w.R }, () => new Array(w.C).fill(0)); w.books.push({ want: src.map((q: number[]) => q.slice()), from: k ? o.from : -1, rows: shape(x, k ? 'open_book' : 'blank'), name: String.fromCharCode(65 + w.books.length % 26) + (w.books.length > 25 ? Math.floor(w.books.length / 26) : ''), last: -1 }); return ok() },
        _wrote: () => { const o = e(), b = w.books[o.book]; b.want[o.a][o.b] = o.c; b.last = o.a; paid('write'); shape(b.rows, 'write'); w.say = page(b, o.a, 'just written'); return rowOf(b, o.a)[o.b] === o.c ? ok() : (w.fault = w.say, wrong(r, w.cur, `write() left ${brief(rowOf(b, o.a)[o.b])} in row ${o.a} of book ${b.name}, where ${o.c} should be`), null) },
        _read: () => {
          const o = e(), b = w.books[o.book], a = rowOf(b, o.a), c = a.findIndex((x: Val, i: number) => x !== b.want[o.a][i]); r.spend(4); w.say = page(b, o.a, 'read aloud'); if (c < 0) return ok(); w.fault = w.say;
          const me = b.rows.a[o.a], by = w.books.find((q: any) => q !== b && q.rows instanceof List && q.rows.a.includes(me)), twin = b.rows.a.findIndex((q: Val, i: number) => q === me && i !== o.a);
          wrong(r, w.cur, `book ${b.name} says ${brief(a[c])} in row ${o.a}, column ${c}, but nobody wrote that there. It should say ${b.want[o.a][c]}${twin >= 0 ? `. Rows ${Math.min(twin, o.a)} and ${Math.max(twin, o.a)} of this book are one and the same list` : by ? `. That row is one and the same list as a row in book ${by.name}` : ''}`); return null;
        },
        _signed: (_v, [x]) => {
          const o = e(); paid('sign'); r.spend(4); if (!(x instanceof List)) raise('TypeError', `sign() must give Pim the page, a list of names, not ${typeName(x)}`); if (o.k === 'sign') w.pages.push({ want: [], list: x }); const p = w.pages[o.page]; p.want.push(o.a); if (o.k === 'more') p.list = x; const a = x.a.slice(-12); w.say = { kind: 'cells', label: `The page that ${o.a} signed. It should hold ${p.want.length} and holds ${x.a.length}`, v: a.map((q: Val) => typeof q === 'string' ? q.slice(0, 14) : '?'), bad: a.flatMap((q: Val, i: number) => p.want.includes(q) ? [] : [i]) };
          if (x.a.length === p.want.length && x.a.every((q: Val, i: number) => q === p.want[i])) return ok(); w.fault = w.say; wrong(r, w.cur, `${o.a} signed ${o.k === 'sign' ? 'a new page' : 'a page'}. It should hold ${p.want.length} name${p.want.length === 1 ? '' : 's'}, but it holds ${x.a.length}`); return null;
        },
      };
    },
    view: r => {
      const w = r.world, show = w.books.slice(-20).filter((b: any) => b.rows), uses = new Map<any, number>(); for (const b of show) if (b.rows instanceof List) for (const q of b.rows.a) uses.set(q, (uses.get(q) ?? 0) + 1);
      const v: number[] = []; for (let i = 0; i < w.R; i++) for (const b of show) { const q = b.rows.a[i], bad = !Array.isArray(q?.a) || q.a.some((x: Val, k: number) => x !== b.want[i][k]); v.push(bad ? 3 : uses.get(q)! > 1 ? 1 : 4) }
      const p: Panel[] = [{ kind: 'grid', label: 'The newest books, one column each, one square for a row. Green: a list of its own. Red: it says what nobody wrote. The rest are lists with more than one owner', w: show.length, v }];
      if (w.fault || w.say) p.push(w.fault ? { ...w.fault, label: `The last thing that went wrong. ${w.fault.label}` } : w.say); p.push({ kind: 'bars', label: 'Ticks that each of your functions has used so far', v: Object.values(w.paid), names: ['blank', 'open_book', 'write', 'sign'] }); return p;
    },
    hints: ['Look at the grid after one write. How many books turned red? Now read the message: two books say the same because they hold the same list.', 'a = b makes no new list. It gives one list a second name. Try print(x is y) for two books, for the same row of two books, and for two rows of a blank book. And page=[]: is that list made at every call, or only once?', 'Copying all rows of a book when it is opened is right, but it is too slow, and most rows are never changed. Rows can stay shared as long as nobody writes in them. So when does a book need its own copy, and of what?', 'def open_book(book):\n    ...        # a new list, with the same rows in it\n\ndef write(book, row, col, number):\n    # give this book its own copy of one row\n    # then change the number in it\n\ndef sign(name, page=None):\n    if page is None:\n        ...'],
    card: { name: 'Aliasing, mutable defaults and copy on write', plain: 'A Python name points at a thing, it does not hold it. If two names point at one list, a change through one is seen through the other. Share what nobody changes, and copy only the part you are about to change.', work: 'A default argument that grows from request to request, a settings dict that one handler changes for all, a grid built with [[0] * n] * n. Copy on write itself is in pandas, in Docker image layers and in fork() on Linux. Here a copy costs one tick for each number. A real computer copies a list much faster than that, but the price still grows with its length.', practise: 'LeetCode 133 Clone Graph, 138 Copy List with Random Pointer. In real Python, call def f(x, seen=[]): seen.append(x) three times and print f.__defaults__ after each call', say: 'What do copy.copy and copy.deepcopy each give you for a list of lists, and what does each cost?', twist: 'Make every row a tuple. Which of the mistakes of tonight can no longer happen, and what does write() look like then?' }, found: ['For the first time in years the clerks argue about the clocks and not about the books.', 'You are the last one to leave. In the back room the kettle is full. Nobody in the shop remembers filling it. "It is always full," says Pim, and laughs, but looks at the door.'],
  },
  {
    id: 'wrapped', title: 'Wrapped', job: 'Give every tool its coats, and open none of them', need: [1, .97, .98], sizes: ['1 tool, 14 orders', '6 tools that jam, 150 orders', '20 tools, 1,600 orders, coats in every order'], par: 107593,
    brief: ['Pim does not let anybody open the tools. But you may put a coat on one. A coat is a new function around the old one: the same values and named values go in, the same part comes out, and the handle still says tool.__name__, because that is how Pim finds it.', 'There are three coats. "timed" calls note(name, ticks) after each use of what is inside it, even when that use failed. "patient" tries again when what is inside jams (TimeoutError), and after five tries it lets the error out. Any other error goes out at once. "remembers" keeps each part. When the same order comes again, it hands over that part and leaves the inside alone.', 'Write dress(tools): a list of functions in, the dressed ones out, in the same order. tool.coats names the coats of a tool, the inner one first. Pim reads the notebook after every order, and the place of a coat matters: timed inside patient writes a line for every try, timed outside it writes one line for all of them.'],
    calls: [['dress(tools)', 'you write this', 'A list of functions in, a list of dressed functions out'], ['tool(size, turns=1)', 'part of the shelf, 60 to 120 ticks', 'Make one part. 40 ticks if it jams. A few tools take a list of sizes, for the places of the holes'], ['tool.coats', 'part of a tool, free', 'The names of its coats, the inner one first, such as ("patient", "timed")'], ['clock()', 'free', 'The tick it is now'], ['note(name, ticks)', '2 ticks', 'Write one line in Pim\'s notebook: the name of the tool, and how long that use took']],
    start: `def dress(tools):
    ready = []
    for tool in tools:
        def timed(*order, **named):
            start = clock()
            part = tool(*order, **named)
            note(tool.__name__, clock() - start)
            return part
        ready.append(timed)
    return ready
`,
    driver: `_shelf(dress(_tools()))
while _go():
    try:
        _done(_pick()(*_order(), **_named()))
    except Exception as _e:
        _failed(_e)
`,
    setup(r, w) {
      const T = [1, 6, 20][w], n = [14, 150, 1600][w], g = [260, 170, 105][w], names = shuffle(TOOLS.slice(), r.rnd).slice(0, T), pick = (k: number) => Math.floor(r.rnd() * k), full: any = { t: 'timed', p: 'patient', r: 'remembers' };
      // Which coats each tool wears, the inner one first. In The rush every order that makes sense is there.
      const wear = shuffle([['t'], ['pt', 'prt', 'rpt', 'rt', 't', 'pr'], ['tp', 'tp', 'tpr', 'trp', 'ptr', 'rtp', 'tr', 'tpr', 'pt', 'pt', 'rt', 'prt', 'prt', 'rpt', 'pr', 'rp', 't', 'p', 'r', 'trp']][w].slice(), r.rnd); let lists = 0;
      const tools = names.map((name, i) => ({ name, wear: wear[i], coats: [...wear[i]].map(c => full[c]), list: w === 2 && wear[i].includes('r') && lists++ < 3, cost: 60 + pick(60), again: 0, wrong: 0, made: new Set<string>() }));
      const seen: any[] = []; let t = 0, odd = 0;
      for (let i = 0; i < n; i++) {
        const old = w && seen.length && r.rnd() < [0, .4, .7][w] ? seen[Math.floor(seen.length * (1 - r.rnd() ** 2 * .999))] : null, tool = old?.tool ?? pick(T), u = r.rnd(); let size = old?.size ?? 1 + pick(60), turns = old?.turns ?? 1 + pick(4), kind = 'ok';
        if (w && !old && u < [0, .12, .16][w]) { kind = 'bad'; size = -size } else if (w && !old && u < [0, .2, .3][w]) { kind = 'dead'; size = 1000 + odd++ } else if (!old) seen.push({ tool, size, turns });
        const l = r.letter(t, t + [2500, 2500, 3000][w], road(r), {}, 'order'); (l as any).e = { tool, size, turns, kind, jams: w && kind === 'ok' && r.rnd() < .3 ? 1 + pick(3) : 0, named: turns > 1 && r.rnd() < .5, key: '' }; t += 1 + gap(r, g);
      }
      Object.assign(r.world, { tools, shelf: [], cur: null, e: null, f: null, uses: [], notes: [], log: [], number: 0, given: new Set(), last: [] as [string, boolean][], fault: null }); r.dawn = Math.round(t * 1.15) + 3000;
    },
    api: r => {
      const w = r.world, told = (key: string) => { const [n, size, turns] = key.split(' '); return `a ${n} of size ${size} with ${turns} turn${turns === '1' ? '' : 's'}` }, tell = (s: string) => { if (w.log.length < 40) w.log.push(s) }, s = (n: number, x: string) => `${n} ${x}${n === 1 ? '' : 's'}`;
      const use = (what: string, ticks: number) => { r.spend(ticks); if (w.uses.length < 400) w.uses.push([what, ticks]); tell(what) };
      const make = (i: number, a: Val[]) => {
        const x = w.tools[i], o = w.e, [v, turns] = a, size = x.list ? (v instanceof List ? v.a.slice(0, 9).map(brief).join('+') : raise('TypeError', `${x.name}() needs a list of holes, not ${typeName(v)}`)) : int(v, 'the size'), key = `${x.name} ${size} ${turns ?? 1}`;
        if (o && (o.kind === 'dead' || o.jams > 0 || w.uses.length >= 400)) { o.jams--; use('jam', 40); raise('TimeoutError', `the ${x.name} tool jammed`) }
        if (x.list ? items(v).some((q: Val) => q < 0) : (size as number) < 0) { use('no such size', 60); raise('ValueError', `there is no ${x.name} of size ${size}`) }
        const same = `${key} ${o?.named}`; if (x.made.has(same) && x.wear.includes('r')) x.again++; x.made.add(same); use('made', x.cost); return new Host(x.name, { size: v, turns: turns ?? 1, number: ++w.number, _key: key });
      };
      /** How many ticks each line of the notebook should tell, worked out from what the tool really did for this order. */
      const lines = (x: any): number[] => { const c = x.wear, t = c.indexOf('t'), all = w.uses.reduce((a: number, u: any) => a + u[1], 0); return t < 0 ? [] : !w.uses.length ? (c.indexOf('r') < t && c.includes('r') ? [0] : []) : c.indexOf('p') > t ? w.uses.map((u: any) => u[1]) : [all] };
      const close = (why: string) => {
        const l = w.cur as Letter, x = w.tools[w.e.tool], n = w.notes, want = lines(x), at = n.findIndex((q: any) => q[0] !== x.name), off = n.findIndex((q: any, i: number) => Math.abs(q[1] - want[i]) > 15), coats = `Its coats, the inner one first: ${x.coats.join(', ')}`;
        const book = !why; why ||= n.length !== want.length ? (x.wear.includes('t') ? `Pim's notebook has ${s(n.length, 'line')} for this ${x.name} order and should have ${want.length}. ${coats}` : `Pim's notebook has ${s(n.length, 'line')} for this ${x.name} order, but the ${x.name} has no timed coat`) : at >= 0 ? `Pim's notebook says ${String(n[at][0]).slice(0, 20)}, but the order was for a ${x.name}` : off >= 0 ? `the notebook says ${n[off][1]} ticks for a use of the ${x.name}, but what is inside the timed coat took ${want[off]}` : '';
        w.last.push([x.name, !why]); if (w.last.length > 24) w.last.shift(); if (!why) right(r, l); else { x.wrong++; w.fault = { why, log: w.log.slice(), red: book ? 'note' : 'Pim' }; wrong(r, l, why) } return null;
      };
      return {
        clock: vm => vm.now, note: (_v, [n, t]) => { r.spend(2); if (typeof n !== 'string') raise('TypeError', `note() needs the name of the tool first, not ${typeName(n)}`); const k = int(t, 'the ticks', 0); if (w.notes.length < 400) w.notes.push([n, k]); tell(`note ${k}`); return null },
        _tools: () => { expects(r, 'dress(tools)'); return new List(w.tools.map((x: any, i: number) => { const f = method(x.list ? `${x.name}(holes, turns=1)` : `${x.name}(size, turns=1)`, (_v, a) => make(i, a)); f.d = new Map<string, Val>([['coats', new Tuple(x.coats.slice())]]); return f })) },
        _shelf: (vm, [x]) => { if (!(x instanceof List || x instanceof Tuple) || x.a.length !== w.tools.length || !x.a.every(works)) raise('TypeError', `dress() must give back a list with ${s(w.tools.length, 'tool')}, one for each it was given`); w.shelf = x.a.map((f: Val) => { let n: Val; try { n = vm.attr(f, '__name__') } catch { n = null } return [n, f] }); return null },
        _go: () => {
          for (; ;) {
            const l = nextUp(r); if (!l) return false; r.spend(1); const o = (l as any).e, x = w.tools[o.tool]; Object.assign(w, { cur: l, e: o, uses: [], notes: [], log: [], f: w.tools.length === 1 ? w.shelf[0][1] : w.shelf.find((q: any) => q[0] === x.name)?.[1] }); if (w.f) return true;
            const why = `Pim looked for the handle marked ${x.name} and did not find it. The handles on the shelf say: ${[...new Set(w.shelf.map((q: any) => brief(q[0])))].slice(0, 4).join(', ')}`; x.wrong++; w.fault = { why, log: ['no handle'], red: 'no' }; w.last.push([x.name, false]); if (w.last.length > 24) w.last.shift(); wrong(r, l, why); if (r.left <= 0) return false;
          }
        },
        _pick: () => w.f,
        _order: () => { const o = w.e, x = w.tools[o.tool], v = x.list ? new List([o.size, o.size + 3]) : o.size; o.key = `${x.name} ${x.list ? `${o.size}+${o.size + 3}` : v} ${o.turns}`; return new Tuple(o.named || o.turns === 1 ? [v] : [v, o.turns]) },
        _named: () => { const o = w.e, d = new Dict(); if (o.named) d.m.set('turns', ['turns', o.turns]); return d },
        _done: (_v, [p]) => {
          const o = w.e, x = w.tools[o.tool], c = x.wear, jam = w.uses.some((u: any) => u[0] === 'jam'); tell(p instanceof Host ? 'Pim: part' : 'Pim: ?');
          if (!(p instanceof Host) || !p.at._key) return close(o.kind === 'ok' ? `Pim asked for a ${x.name} and got ${p === null ? 'None' : typeName(p)}` : `the ${x.name} order could not be made, but Pim was handed something anyway`); if (p.at._key !== o.key) return close(`Pim asked for ${told(o.key)} and got ${told(p.at._key)}`);
          if (jam && !c.includes('p')) return close(`the ${x.name} jammed and was used again, but it has no patient coat. Its jams must go out to Pim`); if (!c.includes('r') && w.given.has(p.at.number)) return close(`Pim got ${x.name} number ${p.at.number} for the second time. This tool has no coat that remembers, so it must make a new part`); w.given.add(p.at.number); return close('');
        },
        _failed: (vm, [e]) => {
          const o = w.e, x = w.tools[o.tool], n = e.c.name, k = w.uses.length, jams = w.uses.filter((u: any) => u[0] === 'jam').length; tell('Pim: error');
          if (n === 'ValueError' && o.kind === 'bad' && w.uses.at(-1)?.[0] === 'no such size') return close(k === 1 ? '' : `the ${x.name} said that there is no such size, and was asked ${k} times. Only a jam is worth another try`);
          if (n === 'TimeoutError' && jams) return close(x.wear.includes('p') ? (jams === 5 ? '' : `the ${x.name} order was given up after ${jams} ${jams === 1 ? 'try' : 'tries'}. A patient coat makes five`) : jams === 1 ? '' : `the ${x.name} was tried ${jams} times, but it has no patient coat`);
          return close(`the ${x.name} order ended with ${n}: ${vm.str(e).slice(0, 80)}`);
        },
      };
    },
    view: r => {
      const w = r.world, x = w.e ? w.tools[w.e.tool] : null, f = w.fault, sign = (q: any) => `${q.name} ${[...q.wear].join('-')}`;
      return [{ kind: 'cells', label: f ? `The last order that went wrong, step by step: ${f.why}` : x ? `The order in hand, step by step. The ${x.name} wears, the inner one first: ${x.coats.join(', ')}` : 'The order in hand, step by step', v: (f ? f.log : w.log).slice(), bad: f ? f.log.flatMap((q: string, i: number) => q.startsWith(f.red) ? [i] : []) : [] }, { kind: 'bars', label: 'Orders that went wrong, for each tool. Letters: its coats, the inner one first (t timed, p patient, r remembers)', v: w.tools.map((q: any) => q.wrong), names: w.tools.map(sign), mark: x ? [w.e.tool] : [], bad: w.tools.flatMap((q: any, i: number) => q.wrong ? [i] : []) }, { kind: 'bars', label: 'The same part made again, although the tool should remember it', v: w.tools.map((q: any) => q.again), names: w.tools.map((q: any) => q.name) }];
    },
    hints: ['Every handle on the shelf now says timed, so Pim cannot find the right tool. Give the names back. Then look at which part comes out of each tool.', 'All your new functions were made in one loop, and they all use the same variable called tool. When do they look at it: when they are made, or when Pim uses them? What is in it by then?', 'A function that makes one function gives it its own variables to keep. Write one small maker for each coat: a function goes in, a function comes out. Such a coat does not care if a bare tool is inside it or another coat. Then the order of the coats is only the order in which you call the makers. functools.wraps copies the handle.', 'from functools import wraps\n\ndef timed(inside):\n    @wraps(inside)\n    def run(*order, **named):\n        start = clock()\n        try:\n            ...\n        finally:\n            ...\n    return run\n\n# patient(inside) and remembers(inside) have the same shape.\n# A list cannot be a key in a dict. Its repr() can.\n\n# in dress, for each tool:\n#     for name in tool.coats:\n#         tool = ...   # the maker with that name, around what you have so far'],
    card: { name: 'Closures and decorators', plain: 'A decorator takes a function and gives back a new one that does something before, after or instead of it. The new one keeps the old one in its closure. A closure keeps the variable, not the value it had. Decorators stack: the one written nearest to the function goes on first, and the order changes what they do.', work: '@app.get in FastAPI, @functools.cache, retry libraries such as tenacity, login checks, tracing and metrics. wraps keeps the name, so logs and error reports still make sense. Two things are simpler here: a real retry waits a little longer before each try, and a real memory needs a limit, such as lru_cache(maxsize=1000), or it grows for ever.', practise: 'Write @retry(times=5, on=TimeoutError) in real Python, a decorator that takes arguments. LeetCode 2623 Memoize is the same idea in JavaScript', say: 'A function has a timer, a retry and a cache around it. Which order do you choose, and what would you see in the metrics if the timer were the inner one?', twist: 'The tools become async functions. Your timed wrapper now writes almost zero ticks for everything. Why?' }, found: ['Pim takes the spring tool off the shelf, uses it, and holds it to one ear. "Same tool," says Pim. "Better manners."', 'One handle is wrapped in old blue thread, tight and very neat, just where a thumb would slip. Pim turns it over twice. "I do not own any blue thread," says Pim.'],
  },
  {
    id: 'own-rules', title: 'Ninety minutes', job: 'Help the cabinet to find every clock', need: [1, .98, .995], sizes: ['16 small jobs, one way of writing', '220 small jobs, two ways of writing', '2,600 small jobs, hundreds of clocks'], par: 15148,
    brief: ['Pim\'s cabinet is a Python dict. Each clock hangs under the time it runs after one winding. On some days Pim writes 1 hour 30, on other days 0 hours 90, and it is the same time. Clocks keep getting lost in there.', 'You write the two classes Pim works with. Span(hours, minutes) is a length of time. Two Spans of the same length are equal, and the cabinet must find a clock under either of them. sorted() must put the shortest first. span.plus(minutes) gives the longer Span, while a clock may still hang under the first one. Some very old labels are only a word, such as "spare". A Span is never equal to a word, but Pim does ask.', 'Walk(doors) is a round past a list of doors, and Pim loops over it with for. Sometimes two watchmen share one Walk, one loop inside the other, and each of them must pass every door.'],
    calls: [['Span(hours, minutes)', 'you write this', 'A length of time. Needs ==, <, a hash and plus(minutes)'], ['Walk(doors)', 'you write this', 'A round past some doors, to loop over'], ['cabinet[span]', 'part of Pim\'s work, 1 tick', 'hash(span) picks the place. If several clocks there have the same hash, each further == costs 1 tick']],
    start: `class Span:
    """A length of time."""
    def __init__(self, hours, minutes):
        self.hours = hours
        self.minutes = minutes

    def __eq__(self, other):
        return self.hours * 60 + self.minutes == other.hours * 60 + other.minutes

    def __hash__(self):
        return hash((self.hours, self.minutes))

    def __lt__(self, other):
        return (self.hours, self.minutes) < (other.hours, other.minutes)

    def plus(self, minutes):
        self.minutes += minutes
        return self


class Walk:
    """The doors a night watchman passes, in order."""
    def __init__(self, doors):
        self.doors = doors
        self.at = 0

    def __iter__(self):
        return self

    def __next__(self):
        if self.at == len(self.doors):
            raise StopIteration
        self.at += 1
        return self.doors[self.at - 1]
`,
    driver: `_see()
_cab = {}
while _go():
    _k = _kind()
    if _k == 'hang':
        _s = Span(*_hm())
        _cab[_s] = _name()
        _hung(_s)
    elif _k == 'find':
        _s = Span(*_hm())
        _found(_s, _cab.get(_s))
    elif _k == 'plus':
        _s = _old().plus(_more())
        _new(_s)
        _cab[_s] = _name()
        _hung(_s)
    elif _k == 'same':
        _same(Span(*_hm()) == Span(*_other()))
    elif _k == 'word':
        try:
            _same(Span(*_hm()) == _word())
        except Exception as _e:
            _broke(_e)
    elif _k == 'row':
        _r = [Span(*_x) for _x in _row()]
        _sorted(_r, sorted(_r))
    else:
        _w = Walk(_doors())
        if _k == 'one':
            _walked([_x for _x in _w])
        else:
            _walked([(_x, _y) for _x in _w for _y in _w])
`,
    setup(r, w) {
      const n = [16, 220, 2600][w], g = [150, 60, 42][w], pick = (k: number) => Math.floor(r.rnd() * k), E: any[] = [], cab = new Map<number, string>(), keys: number[] = [], top = [600, 1500, 5900][w];
      // The same length of time can be written in several ways: 1 hour 30, or 0 hours 90. In the first wave every clock is written the short way.
      const way = (m: number) => { const h = Math.floor(m / 60), d = w && h && r.rnd() < .5 ? 1 + pick(Math.min(h, 3)) : 0; return [h - d, m - (h - d) * 60] }, put = (k: string, x: any) => E.push({ k, ...x });
      const hang = (m: number, from = -1, more = 0) => { const name = 'clock ' + (E.length + 1); put(from < 0 ? 'hang' : 'plus', { m, hm: way(m), name, from, more }); if (!cab.has(m)) keys.push(m); cab.set(m, name) };
      const find = (m: number) => put('find', { m, hm: way(m), want: cab.get(m) ?? null });
      while (E.length < n) {
        const u = r.rnd(); if (keys.length < 2 || u < (E.length < n * .45 ? .55 : .12)) { hang(1 + pick(top)); continue }
        if (u < .72) { const v = r.rnd(); if (w && v < .14) { const f = keys[pick(keys.length)], more = 1 + pick(90); hang(f + more, f, more); find(f) } else find(v < .22 ? 1 + pick(top) : keys[keys.length - 1 - Math.floor(r.rnd() ** 2 * keys.length)]) }
        else if (u < .82) { const m = 1 + pick(top); if (w && r.rnd() < .35) { put('word', { m, hm: way(m), word: ['spare', 'broken', 'ask Pim', 'no key'][pick(4)], want: false }); continue } const o = r.rnd() < .4 ? m : 1 + pick(top); put('same', { m, hm: way(m), hm2: way(o), want: m === o }) } else if (u < .87) { const s = new Set<number>(); while (s.size < 6) s.add(1 + pick(300)); put('row', { ms: [...s], hms: [...s].map(way) }) } else put(w && r.rnd() < .6 ? 'two' : 'one', { doors: shuffle(VILLAGES.slice(0, 20), r.rnd).slice(0, 4) });
      }
      E.length = n; let t = 0; for (const e of E) { const l = r.letter(t, t + [1200, 1500, 2500][w], road(r), {}, 'job'); (l as any).e = e; t += 1 + gap(r, g) }
      Object.assign(r.world, { cur: null, e: null, hung: new Map<number, { o: Val; h: number }>(), base: null, say: null, row: null, fault: null, last: [] as [string, boolean][] }); r.dawn = Math.round(t * 1.15) + 1500;
    },
    api: r => {
      const w = r.world, e = () => w.e, hm = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`, asked = (x: number[]) => `${x[0]} hours ${x[1]}`, past = (good: boolean) => { w.last.push([({ hang: 'hang', find: 'find', plus: 'plus', same: '==', word: '== word', row: 'sorted', one: 'walk', two: 'walk x2' } as any)[w.e.k], good]); if (w.last.length > 30) w.last.shift() };
      const ok = () => { past(true); right(r, w.cur); return null }, bad = (why: string, p?: any, more = '') => { past(false); w.fault = { kind: 'cells', v: [], ...p, label: `The last thing that went wrong: ${why}${more}` }; wrong(r, w.cur, why); return null };
      const moved = (vm: VM, q: any) => { try { return vm.hash(q.o) !== q.h } catch { return true } };
      const span = (x: Val, f: string) => x !== null && typeof x === 'object' ? x : raise('TypeError', `${f} must give a Span, not ${typeName(x)}`);
      return {
        _see: vm => { expects(r, 'Span(hours, minutes)', 'Walk(doors)'); indexed(vm); return null },
        _go: () => { const l = nextUp(r); if (!l) return false; r.spend(1); w.cur = l; w.e = (l as any).e; return true },
        _kind: () => e().k, _hm: () => new Tuple(e().hm.slice()), _name: () => e().name, _more: () => e().more, _doors: () => py(e().doors), _row: () => new List(e().hms.map((x: number[]) => new Tuple(x.slice()))),
        _old: () => (w.base = w.hung.get(e().from))?.o ?? raise('RuntimeError', 'that span is not in the cabinet'),
        _other: () => new Tuple(e().hm2.slice()), _word: () => e().word, _broke: (vm, [x]) => bad(`Pim asked if ${asked(e().hm)} is the same as the word "${e().word}", and your class broke: ${x.c.name}: ${vm.str(x).slice(0, 80)}`, { v: [asked(e().hm), x.c.name, e().word], bad: [1] }),
        _same: (_v, [x]) => { const o = e(), b = o.k === 'word' ? `the word "${o.word}"` : asked(o.hm2); return x === o.want ? ok() : bad(`Pim asked if ${asked(o.hm)} is the same as ${b}, and the answer was ${brief(x)}`, { v: [asked(o.hm), brief(x), b], bad: [1] }) },
        _new: (_v, [x]) => { span(x, 'plus()'); return null },
        _hung: (vm, [x]) => { const o = e(), h = vm.hash(x), was = w.hung.get(o.m), same = o.k === 'plus' && w.base.o === x; if (!was || !vm.eq(was.o, x) || same) w.hung.set(o.m, { o: x, h }); w.say = { text: `${asked(o.hm)} hung`, h, at: h }; return same ? bad(`plus() gave back the same Span. The clock that hung under ${hm(o.from)} now carries ${hm(o.m)}`) : ok() },
        _found: (vm, [s, x]) => {
          const o = e(), h = vm.hash(s), q = w.hung.get(o.m); r.spend(2); w.say = { text: asked(o.hm), h, at: q ? q.h : null }; if (x === o.want) return ok(); const d = (y: number) => ((y % 32) + 32) % 32;
          return bad(q ? `Pim looked for ${asked(o.hm)} in drawer ${d(h)} and got ${x === null ? 'nothing' : brief(x)}. ${moved(vm, q) ? `The right clock still hangs in drawer ${d(q.h)}, but its Span has changed since it was hung` : q.h === h ? 'The right clock hangs there, with the same hash, so == said that they are different' : d(q.h) === d(h) ? 'The right clock hangs there too, but under another hash, and the cabinet compares the hash first' : `The right clock hangs in drawer ${d(q.h)}`}` : `Pim looked for ${asked(o.hm)}, which was never hung, and got ${brief(x)}`, q ? { v: [asked(o.hm), `looked: drawer ${d(h)}, hash ${h}`, `hangs: drawer ${d(q.h)}, hash ${q.h}`], bad: h === q.h ? [] : [1, 2] } : undefined);
        },
        _sorted: (_v, [a, b]) => { const o = e(), at = new Map(a.a.map((x: Val, i: number) => [x, o.ms[i]])), got = b.a.map((x: Val) => at.get(x) as number); r.spend(2); w.row = { v: got.map(hm), bad: got.flatMap((m: number, i: number) => i && m < got[i - 1] ? [i] : []) }; return w.row.bad.length ? bad(`Pim lined up six spans, shortest first, and ${hm(got[w.row.bad[0]])} came after ${hm(got[w.row.bad[0] - 1])}`, w.row) : ok() },
        _walked: (_v, [x]) => { const o = e(), d = o.doors as string[]; const met = new Set(x.a.slice(0, 200).map((q: Val) => items(q).map(brief).join('+'))); const got = x.a.slice(0, 200).map((q: Val) => q instanceof Tuple ? q.a.map(brief).join('+') : brief(q)).join(','), want = (o.k === 'one' ? d : d.flatMap(a => d.map(b => a + '+' + b))).join(','); r.spend(2); return got === want ? ok() : bad(o.k === 'one' ? 'the watchman did not pass every door once' : `two watchmen walked the same ${d.length} doors and should meet in ${d.length * d.length} ways, but ${x.a.length === 0 ? 'nothing' : `only ${x.a.length}`} came out`, ...o.k === 'two' ? [{ kind: 'grid', w: d.length, v: d.flatMap(a => d.map(b => met.has(a + '+' + b) ? 4 : 3)) }, '. A square is one door for the first and one for the second. Red: it never happened'] : []) },
      };
    },
    view: r => {
      const w = r.world, D = 32, d = (h: number) => ((h % D) + D) % D, v = new Array(D).fill(0), cab = r.vm.g.get('_cab'); if (cab instanceof Dict) for (const [k, q] of cab.m) v[d(typeof k === 'string' && k.charCodeAt(0) === 1 ? +k.slice(1, k.indexOf(':')) : typeof q[0] === 'number' ? q[0] : q[0] !== null && typeof q[0] === 'object' ? r.vm.oid(q[0]) : 0)]++;
      const p: Panel[] = [{ kind: 'bars', label: w.say ? `Clocks in each drawer. ${w.say.text} goes to drawer ${d(w.say.h)}` : 'Clocks in each drawer of the cabinet', v, names: v.map((_, i) => String(i)), mark: w.say ? [d(w.say.h)] : [], bad: w.say && w.say.at !== null && w.say.at !== w.say.h ? [d(w.say.at)] : [] }];
      p.push({ kind: 'cells', label: 'The last things Pim did', v: w.last.map((x: any) => x[0]), bad: w.last.flatMap((x: any, i: number) => x[1] ? [] : [i]) }); if (w.fault) p.push(w.fault); else if (w.row) p.push({ kind: 'cells', label: 'The last spans Pim lined up, shortest first', ...w.row }); return p;
    },
    hints: ['Try print(Span(1, 30) == Span(0, 90)). Then print hash() of both. Now find the two drawers on the board.', 'The cabinet does not ask hundreds of Spans "are you equal to this one?" It asks for the hash, goes to one place, and compares only there. What must be true for the hashes of two equal Spans? And what happens to a clock when its Span changes after it was hung?', 'Turn both ways of writing into one number at the very start, in __init__, and let every rule use only that number. plus() makes a new Span. For the Walk: the doors and the place where one watchman stands are two different things.', 'class Span:\n    def __init__(self, hours, minutes):\n        self.total = ...\n    # __eq__, __hash__ and __lt__ look only at self.total\n    # and a word has no total, so what does __eq__ ask first?\n    def plus(self, minutes):\n        return Span(...)\n\nclass Walk:\n    def __iter__(self):\n        ...      # a fresh watchman for every loop'],
    card: { name: 'Value objects: __eq__, __hash__, __lt__ and iterators', plain: 'Equal things must have equal hashes, and a key must not change while it is in a dict. A thing you can loop over gives every loop its own iterator.', work: 'Keys for caches, removing duplicates, money, dates and units. @dataclass(frozen=True) writes __eq__ and __hash__ for you and stops changes. The board shows 32 drawers; a real dict gets more places as it grows, and tries another place when one is taken.', practise: 'LeetCode 706 Design HashMap, 981 Time Based Key-Value Store. In real Python, write a class with __eq__ but no __hash__ and put it in a set', say: 'What goes wrong if __hash__ always returns 1? And what if it uses a field that can change?', twist: 'In Python, __eq__ can also say "I do not know" and let the other side answer. What does it return then, and when does that help?' }, found: ['Pim opens every drawer, one after the other, and finds nothing lost. This takes until midnight, because each clock has to be admired.', 'At the back of the last drawer hangs a clock that nobody ever hung there. It runs perfectly. On its back is the lamp with two flames, and a date from ten years ago.'],
  },
  {
    id: 'two-jobs', title: 'Two hands', job: 'Mend every clock, and never stand still beside one', need: [1, .97, .97], sizes: ['5 clocks, one after the other', '60 clocks, some of them hopeless', '800 clocks before the fair'], par: 135316, boss: true, storm: .7,
    brief: ['Tomorrow is the clock fair, and every valley has sent its broken clocks tonight. You have two hands. Most of the work is waiting: glue dries, the forge makes a part, one clock needs the result of another.', 'Each job has job.work. Start it with job.work.send(None). It runs until the clock must wait, and gives you a pair. ("pause", ticks): when that time has passed, send(None). ("part", name): order(name) gives a ticket, and from tick ticket.ready on you can collect(ticket) and send the part. ("job", id): send the value that this job ended with. It is always a clock that came earlier, and never a hopeless one.', 'When a clock is done, send raises StopIteration. Its .value goes to finish(job, value). Owners come back at job.due.', 'Sometimes the forge breaks a part, and collect raises TimeoutError. The work knows what to do then: hand it over with job.work.throw(error), and you get the next pair, just as from send. And some clocks are all rust. Their work raises ValueError. Give them to scrap(job), and do not let them stop the shop.'],
    calls: [...W, ['clock()', 'free', 'The tick it is now'], ['rest(ticks)', '1 tick', 'Sleep that long, or until a new clock comes in'], ['order(name)', '4 ticks', 'Order a part at the forge. The ticket has .ready and .name'], ['collect(ticket)', '3 ticks', 'Get the part. Stands and waits if it is too early'], ['finish(job, value)', '3 ticks', 'Give a clock back, with the value its work ended with'], ['scrap(job)', '3 ticks', 'Give up on a clock that is beyond mending']],
    start: `results = {}

def mend(job):
    answer = None
    while True:
        try:
            kind, what = job.work.send(answer)
        except StopIteration as end:
            results[job.id] = end.value
            finish(job, end.value)
            return
        if kind == 'pause':
            until = clock() + what
            while clock() < until:
                rest(until - clock())
            answer = None
        elif kind == 'part':
            answer = collect(order(what))
        else:
            answer = results[what]

while is_open():
    wait()
    mend(take())
`,
    setup(r, w) {
      const n = [5, 60, 800][w], g = [500, 300, 300][w], pick = (k: number) => Math.floor(r.rnd() * k), J: any[] = [], parts = new Map<string, { time: number; broken: boolean }>(), long = [300, 3000, 160000][w], some = () => 100 * Math.ceil(long * (.6 + r.rnd() * .4) / 100), near = (t: number) => J.slice(-60).filter(q => q.kind !== 'rust' && q.at + q.end < t + long * .9);
      /** One long wait cut into k pieces, on whole hundreds, so that clocks are often ready at the same tick. */
      const cut = (k: number) => { const all = some(), p = Array.from({ length: k }, () => .3 + r.rnd()), s = p.reduce((a, b) => a + b, 0); return p.map(q => 100 * Math.max(1, Math.round(all * q / s / 100))) };
      let t = 0; for (let i = 0; i < n; i++) {
        const u = w ? r.rnd() : [.1, .5, .1, .6, .2][i], id = i + 1, x: any = { id, value: 1000 + pick(9000), wish: null, fault: '', done: -1, kind: 'glue', args: [], end: 0 };
        if (u < .4) { x.args = cut(2 + pick(2)); x.end = x.args.reduce((a: number, b: number) => a + b, 0) }
        else if (u < .72) { x.kind = 'fit'; x.args = cut(1 + pick(3)).map((time, k) => { const name = `${TOOLS[pick(TOOLS.length)]} ${id}-${k + 1}`, broken = w > 0 && r.rnd() < .25, again = 100 * Math.ceil(time / 300); parts.set(name, { time, broken }); parts.set('spare ' + name, { time: again, broken: false }); x.end += time + (broken ? again : 0); return name }) }
        else if (u < .95 && near(t).length) { const ok = near(t), o = ok[pick(ok.length)], a = some(); x.kind = 'pair'; x.args = [o.id, a]; x.end = Math.max(a, o.at + o.end + 600 - t) }
        else { x.kind = w ? 'rust' : 'glue'; const a = some(); x.args = w ? [a] : [[a]]; x.end = a }
        x.at = t; x.l = r.letter(t, t + x.end + [2500, 2500, 2300][w], road(r), { work: null }, 'job'); x.l.j = x; J.push(x); t += !w ? 900 + gap(r, g) : r.rnd() < .5 ? gap(r, g * 1.9) : 1 + pick(8);
      }
      Object.assign(r.world, { J, parts, fns: null, open: new Set<any>(), idle: [] as number[], tick: 0, last: [] as [string, boolean][], said: '' }); r.dawn = Math.round(Math.max(...J.map(q => q.at + q.end)) * 1.12) + 4000;
    },
    api: r => {
      const w = r.world, job = (n: number) => w.J[n - 1], spoil = (x: any, why: string) => { x.fault ||= why }, now = () => r.vm.now;
      const past = (x: any, before: number) => { const bad = r.good === before, l = x.l as Letter; w.last.push([`job ${x.id}`, !bad]); if (w.last.length > 24) w.last.shift(); if (bad) w.said = x.fault || `job ${x.id} was ${now() - l.due} ticks late` };
      const held = (h: Val, f: string) => { const l = r.held(h, f); return (l as any).j };
      const ripe = (x: any): number => !x.wish ? Infinity : x.wish.kind === 'job' ? (job(x.wish.what).done >= 0 ? job(x.wish.what).done : Infinity) : x.wish.ready;
      const work = (vm: VM, x: any): Val => { if (!w.fns) { const g = new Map<string, Val>(); vm.call(new Fn(compile(JOBS, 'driver'), null, [], g), []); w.fns = g } return vm.call(w.fns.get(x.kind), x.kind === 'glue' || x.kind === 'fit' ? [x.id, py(x.args.flat())] : [x.id, ...x.args]) };
      return {
        clock: () => now(),
        take: vm => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? 'the tray is empty. Call wait() or rest() first' : 'the tray is empty and no more jobs will come tonight'); l.state = 'hand'; const x = (l as any).j; l.h.at.work = x.gen = work(vm, x); w.open.add(x); x.wish = { kind: 'new', ready: l.at }; return l.h },
        rest: (vm, [t]) => { const d = int(t, 'the ticks to rest', 0); r.spend(1); if (r.tray.length) return null; const to = Math.min(vm.now + d, r.nextL < r.L.length ? r.L[r.nextL].at : Infinity); if (to > vm.now) { r.waited += to - vm.now; vm.sleep(to - vm.now); r.sync() } return null },
        order: (_v, [n]) => { if (typeof n !== 'string') raise('TypeError', `order() needs the name of a part, not ${typeName(n)}`); const p = w.parts.get(n); if (!p) raise('ValueError', `nobody asked for a part called ${n}`); r.spend(4); const x = job(+n.split(' ').at(-1)!.split('-')[0]), ready = now() + p.time; if (x.wish?.what === n && x.wish.ready === Infinity) x.wish.ready = ready; return new Host('ticket', { name: n, ready }) },
        collect: (vm, [h]) => { if (!(h instanceof Host) || h.kind !== 'ticket') raise('TypeError', `collect() needs a ticket from order(), not ${typeName(h)}`); r.spend(3); if (h.at.ready > vm.now) { r.waited += h.at.ready - vm.now; vm.sleep(h.at.ready - vm.now); r.sync() } if (w.parts.get(h.at.name).broken) raise('TimeoutError', `the forge broke the ${h.at.name}`); return new Host('part', { name: h.at.name }) },
        finish: (vm, [h, v]) => { const x = held(h, 'finish'), good = r.good; if (!x.gen.done) raise('ValueError', `job ${x.id} is not finished. Its work has not raised StopIteration yet`); r.spend(3); w.open.delete(x); x.done = now(); const l = x.l as Letter; if (x.kind === 'rust') spoil(x, `job ${x.id} is beyond mending. Give it to scrap()`); if (!x.fault && !vm.eq(v ?? null, x.value)) spoil(x, `job ${x.id} ended with ${x.value}, but finish() was given ${brief(v)}`); if (x.fault) wrong(r, l, x.fault); else r.deliver(l, l.road); past(x, good); return null },
        scrap: (_v, [h]) => { const x = held(h, 'scrap'), good = r.good; r.spend(3); w.open.delete(x); x.done = now(); if (x.kind === 'rust' && x.gen.done && !x.fault) r.deliver(x.l, x.l.road); else wrong(r, x.l, x.fault || `job ${x.id} was thrown away, but it could still be mended`); past(x, good); return null },
        _touch: (_v, [n]) => { r.spend(15); if ((w.tick++ & 7) === 0) { let k = r.tray.length; for (const x of w.open) if (ripe(x) <= now()) k++; w.idle.push(k); if (w.idle.length > 80) w.idle.shift() } job(n).wish = null; return null },
        _ask: (_v, [n, kind, what]) => { const x = job(n); x.wish = { kind, what, ready: kind === 'pause' ? now() + what : Infinity }; return new Tuple([kind, what]) },
        _woke: (vm, [n, v]) => {
          const x = job(n), q = x.wish; x.wish = null; if (q.kind === 'pause') { if (now() < q.ready) spoil(x, `job ${n} asked for a pause and was touched ${q.ready - now()} ticks too early`) }
          else if (q.kind === 'part') { if (!(v instanceof Host) || v.kind !== 'part' || v.at.name !== q.what) spoil(x, `job ${n} asked for the part ${q.what} and was given ${brief(v)}`) }
          else { const o = job(q.what); if (o.done < 0) spoil(x, `job ${n} needed the result of job ${q.what}, which was not finished yet`); else if (!vm.eq(v, o.value)) spoil(x, `job ${n} needed the result of job ${q.what}, ${o.value}, and was given ${brief(v)}`) } return null;
        },
        _told: (_v, [n]) => { const x = job(n), q = x.wish; if (q && !(q.kind === 'part' && w.parts.get(q.what)?.broken && now() >= q.ready)) spoil(x, `job ${n} was told that ${q.what} broke, but it did not`); x.wish = null; return null },
        _sum: (_v, [n]) => job(n).value,
      };
    },
    view: r => {
      const w = r.world, t = r.vm.now, a: any[] = [...w.open, ...r.tray.slice(0, 60).map((l: any) => l.j)].slice(0, 60), ripe = (x: any) => !x.gen ? x.at : !x.wish ? t : x.wish.kind === 'job' ? (w.J[x.wish.what - 1].done >= 0 ? w.J[x.wish.what - 1].done : Infinity) : x.wish.ready, at = (f: (x: any) => boolean) => a.flatMap((x, i) => f(x) ? [i] : []);
      return [{ kind: 'cells', label: 'The clocks in your hands and in the tray, and what they wait for. Lit: ready now. Red: ready for a long time', v: a.map(x => !x.gen ? 'tray' : ({ new: 'new', pause: 'dry', part: 'part', job: 'job' } as any)[x.wish?.kind] ?? 'hands'), mark: at(x => ripe(x) <= t && t - ripe(x) <= 400), bad: at(x => t - ripe(x) > 400), dim: at(x => ripe(x) > t) }, { kind: 'line', label: 'Clocks that are ready and wait for your hands', v: w.idle.slice() }, { kind: 'cells', label: `The last clocks that left your hands${w.said ? `. The last one that went wrong: ${w.said}` : ''}`, v: w.last.map((x: any) => x[0]), bad: w.last.flatMap((x: any, i: number) => x[1] ? [] : [i]) }];
    },
    hints: ['Look at the board. While you stand beside one clock, the others turn red: they are ready, and nobody touches them.', 'send() comes back to you each time a clock must wait. You do not have to finish it before you touch the next one. What do you have to write down about a clock, so that you can come back to it?', 'Keep a queue of clocks that can go on now, and a heap of clocks that can go on later, earliest tick first. Rest only until the first of them. If two have the same tick, Python compares the next thing in the tuple, and two jobs cannot be compared. Put a counting number there.', '# go_on(job, value, error):\n#     send or throw, then look at the pair:\n#     pause -> into the heap\n#     part  -> order it, into the heap with its ticket\n#     job   -> is the value there? if not, note who waits for it\n#     StopIteration -> wake those who wait for this job, finish\n#     ValueError    -> scrap\n\nwhile is_open():\n    # 1. new clocks from the tray into the queue\n    # 2. everything in the heap that is ready now into the queue\n    # 3. one clock from the queue: go_on(...)\n    #    or, if the queue is empty, rest until the heap is ready'],
    card: { name: 'An event loop (cooperative scheduling with coroutines)', plain: 'One worker, many tasks. A task runs until it must wait, gives the control back, and the loop wakes it when its answer is there.', work: 'This is the machine inside asyncio. await gives the control back as yield did tonight. The loop has a queue of what can run now and a heap of timers, a Future knows who waits for it, and a failed call is thrown into the task at its await. The forge tonight takes any number of orders; a real server does not.', practise: 'Open Lib/asyncio/tasks.py in your own Python folder and find where a Task calls send and throw. Then rewrite tonight with async def, asyncio.sleep and asyncio.gather', say: 'One task calculates for two seconds without a single await. What happens to the other thousand, and what are two ways to fix it?', twist: 'Give every clock a time limit. When it is over, throw an error into its work, and make sure that its finally block still runs.' }, found: ['At dawn eight hundred clocks strike together, and for the length of one breath they are all right. Pim does not laugh. Pim listens.', 'Inside the oldest clock, the one no owner came for, there is the lamp with two flames and one line in a small, careful hand: "I heard it running wrong, and I said nothing. Now I mend what I hear."', '"Somebody was here before you," says Pim, and fills the kettle. "They never took any money. They only asked which road goes on from here."'],
  },
];
