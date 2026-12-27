import { Bound, ClassM, Cls, Deque, Dict, Fn, Gen, Inst, Iter, List, Prop, PSet, Static, Tuple, raise, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { Flt, Host, NAMES, VILLAGES, gap, int, js, py, shuffle } from '../kit.ts';

/** What is inside a value that can change, one level deep, or null. */
const inOf = (x: Val): Val[] | null => x instanceof List || x instanceof Tuple || x instanceof Deque ? x.a : x instanceof Dict ? [...x.m.values()].flat() : x instanceof PSet ? [...x.m.values()] : x instanceof Inst || (x instanceof Cls && !x.sys) ? [...x.d].flat()
  : x instanceof Fn ? [...x.defs, ...(x.d ? [...x.d].flat() : []), x.env] : x instanceof Prop ? [x.get, x.set] : x instanceof Static || x instanceof ClassM ? [x.f] : x instanceof Bound ? [x.self, x.f] : x && typeof x === 'object' && Array.isArray(x.v) && 'up' in x ? [...x.v, x.up] : null;
/** Remembers everything that all houses could reach together: globals, class attributes, default values of arguments, closures. One file runs in every house, so a change in one of them would be a magic wire. */
export const share = (r: Run) => {
  const g = new Map([...r.vm.g].filter(([k]) => k[0] !== '_')), seen = new Set<Val>(), all: { x: Val; was: Val[]; k: string }[] = [];
  for (const [k, top] of g) { const todo: Val[] = [top]; while (todo.length) { const x = todo.pop(); if (x === null || typeof x !== 'object' || seen.has(x)) continue; seen.add(x); if (x instanceof Iter || x instanceof Gen) raise('RuntimeError', `'${k}' lives outside the functions and counts on with each use, so all would share it. Make it where one of them starts`); const was = inOf(x); if (was) { if (!(x instanceof Tuple)) all.push({ x, was: was.slice(), k }); todo.push(...was) } } }
  r.world.shared = { g, all, n: r.vm.g.size };
};
/** Says what was changed since share(), or ''. */
export const leak = (r: Run): string => {
  const { g, all, n } = r.world.shared; if (r.vm.g.size !== n) { const k = [...r.vm.g.keys()].find(k => k[0] !== '_' && !g.has(k)); if (k !== undefined) return `made '${k}', which lives outside the functions` }
  for (const [k, x] of g) if (r.vm.g.get(k) !== x) return `changed '${k}', which lives outside the functions`;
  for (const { x, was, k } of all) { if (x instanceof Fn && !x.d && !x.defs.length) continue; const now = inOf(x)!; if (now.length !== was.length || now.some((y, i) => y !== was[i])) return g.get(k) instanceof Fn ? `changed something that belongs to the function ${k}() itself, such as the default value of an argument. It is made only once, so all use the same one` : g.get(k) instanceof Cls ? `changed something that belongs to the class ${k} itself, so all share it` : `changed '${k}', which lives outside the functions` } return '';
};
/** Calls a function of the player. */
const ask = (r: Run, f: string, a: Val[], who: string, keep: string): Val => {
  const x = r.vm.g.get(f); if (x === undefined) raise('NameError', `${who} look for a function called ${f}, but your file does not have one`); const v = r.vm.call(x, a), why = leak(r); if (why) raise('RuntimeError', `${who} share no memory, but ${f}() ${why}. ${keep}`); return v;
};
/** A row of things that will happen, soonest first. */
type Ev = { at: number; seq: number; k: string;[x: string]: any };
const post = (w: any, at: number, k: string, x: any = {}) => { const e: Ev = { ...x, at: Math.round(at), seq: w.seq++, k }, q: Ev[] = w.q; let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m].at > e.at || (q[m].at === e.at && q[m].seq > e.seq)) lo = m + 1; else hi = m } q.splice(lo, 0, e) };
const nextOf = (r: Run, on: Record<string, (e: any) => void>) => (vm: VM) => { const w = r.world; if (r.left <= 0 || !w.q.length) return false; const e = w.q.pop(); if (e.at > vm.now) { r.waited += e.at - vm.now; vm.sleep(e.at - vm.now) } on[e.k](e); return true };
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];

// ---------- the same diary ----------
type Call = { h: Host; id: number; road: number; text: string; round: number; tower: number; fine: number; done: number; at: number };
type Tower = { me: Inst; id: number; dark: boolean; side: number; leads: boolean; round: number; voted: number; yes: Set<number>; since: number; quiet: number; rung: number; rang: string[]; told: { round: number; n: number } };
const BEAT = 1500, PAGE = 8, PATIENT = 40000, TOLD = 'Keep what one tower knows on me';
const book = (t: Tower): Val[] => { const l = t.me.d.get('diary'); return l instanceof List ? l.a : raise('TypeError', `me.diary of tower ${t.id} is ${typeName(l ?? null)} now. It must stay a list of lines`) };
const roundOf = (x: Val): number => x instanceof Host && x.kind === 'line' ? x.at.round : raise('TypeError', `there is ${typeName(x ?? null)} in a diary. A diary may only hold lines from the pages`);
const says = (x: Val): string => x instanceof Host && x.kind === 'line' ? x.at.call : '?';
const most = (w: any, t: Tower) => !t.dark && w.of.filter((o: Tower) => !o.dark && o.side === t.side).length > w.N / 2;
const near = (a: Tower, b: Tower) => !a.dark && !b.dark && a.side === b.side;
/** The caller that most of the towers can hear, if there is one. */
const caller = (w: any): Tower | null => { let b: Tower | null = null; for (const o of w.of) if (o.leads && most(w, o) && (!b || o.round > b.round)) b = o; return b };
const call = (r: Run, f: string, t: Tower, x: Val[]) => { const d = t.me.d; d.set('id', t.id); d.set('round', t.round); d.set('rung', t.rung); const v = ask(r, f, [t.me, ...x], 'the towers', TOLD); check(r, t); return v };
/** What a bell has rung cannot be taken back, so the start of the diary must stay as it was. */
const check = (r: Run, t: Tower) => { const w = r.world, a = book(t); for (let i = Math.max(0, t.rung - 60); i < t.rung; i++) if (says(a[i]) !== t.rang[i] && !w.clash.has(i)) { fault(r, i, `tower ${t.id} had rung line ${i + 1} as "${t.rang[i]}", a line of round ${roundOf(w.truth[i])}. Now its diary has ${a[i] ? `"${says(a[i])}" of round ${roundOf(a[i])}` : 'nothing'} there`); return } };
const fault = (r: Run, i: number, why: string) => { const w = r.world; w.clash.add(i); w.spot ??= { i, why }; r.blame(why); r.emit('crash') };
const hop = (r: Run) => 200 + Math.floor(r.rnd() * 500);
/** A note on the wire. It can be lost, come late, or come twice. */
const wire = (r: Run, k: string, a: number, b: number, x: any) => { const w = r.world, now = r.vm.now; if (w.q.length > 6000) raise('RuntimeError', 'there are thousands of notes on the wires at once. Does every answer make new pages, and every page new answers?'); if (r.rnd() < w.loss) return; post(w, now + hop(r) + (r.rnd() < w.loss ? 3000 : 0), k, { a, b, ...x }); if (k === 'page' && r.rnd() < w.twin) post(w, now + 3000 + r.rnd() * 7000, k, { a, b, ...x }) };
const give = (r: Run, c: Call, t: Tower) => { const w = r.world, a = book(t); let i = a.length - 1; while (i >= 0 && i > a.length - 250 && (a[i] as Host)?.at?.call !== c.text) i--; if (i < 0 || (a[i] as Host)?.at?.call !== c.text) a.push(new Host('line', { round: t.round, call: c.text })); c.tower = t.id; c.round = t.round; c.fine = w.fine; r.emit('link', { road: c.road, n: t.id * 5 }) };
const lead = (r: Run, t: Tower) => { const w = r.world; t.leads = true; t.since = r.vm.now; w.trap?.(t); r.emit('light', { road: t.id * 5 }); call(r, 'on_lead', t, []); if (t.leads) beat(r, t, t.round) };
const beat = (r: Run, t: Tower, round: number) => { if (!t.leads || t.round !== round || t.dark) return; post(r.world, r.vm.now + BEAT, 'beat', { t, round }); call(r, 'on_beat', t, []) };
const calm = (r: Run, t: Tower) => { t.quiet = r.vm.now + 9000 + Math.floor(r.rnd() * 10000) };
const newer = (t: Tower, round: number) => { if (round > t.round) { t.round = round; t.voted = -1; t.leads = false } };
const sleep = (r: Run, t: Tower) => { t.dark = true; t.leads = false; for (const k of [...t.me.d.keys()]) if (!['id', 'round', 'diary', 'rung'].includes(k)) t.me.d.delete(k); r.emit('dark', { road: t.id * 5 }) };
const wake = (r: Run, t: Tower) => { if (t.dark) { t.dark = false; r.emit('light', { road: t.id * 5 }) } calm(r, t) };
/** This tower loses patience first. */
const eager = (r: Run, t: Tower) => { const w = r.world; for (const o of w.of) if (o !== t) o.quiet = Math.max(o.quiet, r.vm.now + 15000 + Math.floor(r.rnd() * 6000)); newer(t, Math.max(...w.of.filter((o: Tower) => near(o, t)).map((o: Tower) => o.round))); t.quiet = r.vm.now + 15 };
const order = (w: any): Call | null => w.calls[w.next] ? w.calls[w.next++] : null;
const TROUBLE: Record<string, (r: Run, w: any) => Generator<[() => boolean, number]>> = {
  // One tower sleeps for a while and must catch up. In the last wave it sleeps so long that nobody can wait for all seven.
  *nap(r, w) { const t = pick(r, w.of.filter((o: Tower) => o !== caller(w))) as Tower; w.news = `Tower ${t.id} went dark`; sleep(r, t); yield [() => false, w.wave === 2 ? 76000 : 12000]; w.news = `Tower ${t.id} is back`; wake(r, t); yield [() => false, 15000] },
  // The wire breaks. The old caller goes on writing on the small side.
  *cut(r, w) { const c = caller(w)!, m = (w.N - 1) / 2; shuffle(w.of.filter((o: Tower) => o !== c), r.rnd).forEach((o: Tower, i: number) => { o.side = i < m - 1 ? 0 : 1 }); w.news = `The wire is cut. Tower ${c.id} is on the small side`; r.emit('strike'); w.to = c; w.cap = 6; yield [() => !!caller(w), 30000]; yield [() => false, 18000]; w.to = null; for (const o of w.of) o.side = 0; w.news = 'The wire is mended'; yield [() => false, 20000] },
  // A tower that slept through a part of the night wakes and wants to call.
  *short(r, w) { const c = caller(w)!, t = pick(r, w.of.filter((o: Tower) => o !== c)) as Tower; w.news = `Tower ${t.id} went dark`; sleep(r, t); yield [() => book(c).length - book(t).length > 4, 25000]; yield [() => false, 3000]; if (caller(w) !== c) { wake(r, t); return } sleep(r, c); wake(r, t); eager(r, t); w.news = `Tower ${c.id} went dark. Tower ${t.id} is back with an old diary and wants to call`; yield [() => !!caller(w), 60000]; yield [() => false, 15000]; wake(r, c); w.news = `Tower ${c.id} is back`; yield [() => false, 15000] },
  // The caller on the small side writes a long diary that nobody agreed to, then wants to call again.
  *long(r, w) { const c = caller(w)!, m = (w.N - 1) / 2; shuffle(w.of.filter((o: Tower) => o !== c), r.rnd).forEach((o: Tower, i: number) => { o.side = i < m - 1 ? 0 : 1 }); w.news = `The wire is cut. Tower ${c.id} is on the small side and goes on writing`; r.emit('strike'); w.to = c; w.cap = 5; w.strict = true; yield [() => !!caller(w), 40000]; const d = caller(w); w.to = d; w.cap = 2; yield [() => d !== null && d.rung > c.rung, 20000]; w.to = c; w.cap = 12; yield [() => !d || book(c).length > book(d).length + 2, 30000]; w.to = null; w.strict = false; for (const o of w.of) o.side = 0; if (d) { sleep(r, d); eager(r, c); w.news = `The wire is mended, tower ${d.id} went dark. Tower ${c.id} has the longest diary and wants to call` } yield [() => !!caller(w), 60000]; yield [() => false, 15000]; if (d) wake(r, d); yield [() => false, 15000] },
  // The picture 8 of the Raft paper: an old line on most towers can still be replaced.
  *eight(r, w) {
    w.hold = true; yield [() => w.of.every((o: Tower) => !o.dark && book(o).length === book(w.of[0]).length && o.rung === book(o).length), 30000]; const c = caller(w), m = (w.N - 1) / 2; if (!c) { w.hold = false; return }
    const rest: Tower[] = shuffle(w.of.filter((o: Tower) => o !== c), r.rnd); rest.forEach((o, i) => { o.side = i < m - 1 ? 0 : 1 }); const e = rest[m], x = order(w); if (x) give(r, x, c); w.news = `The wire is cut. Tower ${c.id} wrote a line that few towers have`;
    yield [() => rest.slice(0, m - 1).every(o => book(o).length >= book(c).length), 12000]; sleep(r, c); eager(r, e); w.trap = (t: Tower) => { if (t !== e) return; const y = order(w); if (y) give(r, y, e); e.side = 2; w.trap = null; w.news = `Tower ${e.id} calls, writes one line, and its wire breaks too` };
    yield [() => e.leads, 15000]; w.trap = null; yield [() => false, 2000]; sleep(r, e); for (const o of w.of) o.side = 0; wake(r, c); eager(r, c); w.news = `Tower ${c.id} is back, calls again, and brings its old line to everybody`;
    yield [() => c.leads, 15000]; yield [() => false, 16000]; sleep(r, c); wake(r, e); eager(r, e); w.news = `Tower ${c.id} went dark. Tower ${e.id} is back, with a line of a later round`; yield [() => e.leads, 15000]; w.hold = false; wake(r, c); yield [() => false, 25000];
  },
};
function* fate(r: Run, w: any, list: string[]): Generator<[() => boolean, number]> { for (const [i, k] of list.entries()) { yield [() => w.next >= w.calls.length * (i + .35) / list.length && w.of.every((o: Tower) => !o.dark && !o.side) && !!caller(w), Infinity]; yield [() => { const c = caller(w); return !!c && w.of.every((o: Tower) => book(o).length > book(c).length - 10) }, 120000]; yield* TROUBLE[k](r, w); w.hold = w.strict = false; w.to = null; w.trap = null } }

// ---------- the old key ----------
/** One ringer with one job. try: goes up with every new key, so that notes of an old one are known. base: how many writes the book had when he read it. */
type Ringer = { id: number; name: string; bell: number; add: number; at: number; due: number; road: number; turn: number; no: number; read: number; base: number; busy: boolean; rec: KeyRec | null; done: number };
type KeyRec = { no: number; name: string; seg: { t: number; s: number }[] };
const SLACK = 30000, BELLS = 'Tom,Grace,Martin,Agatha,Boom,Dove,Jonah,Mercy'.split(','), COL = 400, KEEP = 'Keep what the desk knows on desk, and what the shelf knows on shelf';
const seg = (r: Run, j: Ringer, s: number) => { j.rec?.seg.push({ t: r.vm.now, s }) };
const walk = (r: Run) => 60 + Math.floor(r.rnd() * 120);

// ---------- what came before ----------
type Text = { id: number; tower: number; place: number; at: number; seen: number[]; read: Set<number>; stamp: Val; key: Val };
/** One thing for the player to judge: a text is written (kind 0), or a text arrives at a tower that has other texts on the same board (kind 1). */
type Step = { at: number; kind: number; x: Text; tower: number; mine: number[] };
const VERDICTS = ['newer', 'older', 'both'], KINDS = ['old put over new', 'new thrown away', 'lost without a word', 'false alarm', 'wrong order'];
/** A stamp goes over a wire, so the other side gets a copy that shares nothing. n: how many values it has. */
const wired = (x: Val, deep = 0): { v: Val; n: number } => {
  if (deep > 6) raise('ValueError', 'this stamp is nested too deep'); if (x === undefined || x === null) return deep ? { v: null, n: 1 } : raise('TypeError', 'stamp() returned nothing. Return the stamp for the new text'); if (typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt) return { v: x, n: 1 }; if (typeof x === 'string') return { v: x, n: Math.max(1, Math.ceil(x.length / 8)) };
  if (x instanceof List || x instanceof Tuple) { const a = x.a.map(y => wired(y, deep + 1)), v = a.map(y => y.v); return { v: x instanceof List ? new List(v) : new Tuple(v), n: a.reduce((n, y) => n + y.n, 0) } }
  if (x instanceof PSet) { const s = new PSet(); let n = 0; for (const [k, v] of x.m) { const c = wired(v, deep + 1); s.m.set(k, c.v); n += c.n } s.fz = x.fz; return { v: s, n } }
  if (x instanceof Dict) { const d = new Dict(); let n = 0; d.def = x.def; d.counter = x.counter; for (const [k, [a, b]] of x.m) { const c = wired(b, deep + 1), e = wired(a, deep + 1); d.m.set(k, [e.v, c.v]); n += c.n + e.n } return { v: d, n } }
  if (x instanceof Inst && !x.c.members) { const o = new Inst(x.c); let n = 0; for (const [k, v] of x.d) { const c = wired(v, deep + 1); o.d.set(k, c.v); n += c.n } return { v: o, n } }
  return raise('TypeError', `a stamp goes over the wire. It can hold numbers, texts, lists, tuples, sets and dicts, not ${typeName(x)}`);
};

// ---------- both off duty ----------
type Page = { box: string; name: string; v: { no: number; val: any }[]; h: Tuple };
type Visit = { id: number; kind: string; who: string; box: string; name: string; hour: number; add: number; at: number; due: number; road: number; saw: number; start: number; end: number; reads: Page[]; boxes: string[]; writes: [Page | null, any][]; tries: number; h: Host | null; st: number; told: string; from: number };
const DOES: Record<string, string> = { home: 'goes home', on: 'comes on duty', tally: 'adds strokes', room: 'takes a room', report: 'only reads', close: 'closes the week' };
const ALWAYS = 'Who went first, each time?';
const at = (p: Page, no: number): any => { for (let i = p.v.length - 1; i >= 0; i--) if (p.v[i].no <= no) return p.v[i].val; return undefined };
/** What a visitor sees in the copy number `no`, and what he then wants to write. */
const wish = (w: any, x: Visit, no: number): { reads: Page[]; writes: [Page | null, any][] } => {
  const box: Page[] = w.boxes.get(x.box) ?? [], seen = box.filter(p => at(p, no) !== undefined), own = seen.find(p => p.name === x.name)!;
  if (x.kind === 'home') return { reads: seen, writes: at(own, no) === 'on' && seen.filter(p => at(p, no) === 'on').length > 1 ? [[own, 'off']] : [] };
  if (x.kind === 'on') return { reads: [own], writes: [[own, 'on']] };
  if (x.kind === 'tally') return { reads: [own], writes: [[own, at(own, no) + x.add]] };
  if (x.kind === 'room') { const busy = seen.filter(p => at(p, no) === x.hour); return { reads: busy, writes: busy.length ? [] : [[null, x.hour]] } }
  if (x.kind === 'close') { const all: Page[] = w.report; return { reads: [w.sum, ...all], writes: [[w.sum, at(w.sum, no) + all.reduce((n, p) => n + at(p, no), 0)], ...all.map((p): [Page, any] => [p, 0])] } }
  return { reads: w.report.filter((p: Page) => at(p, no) !== undefined), writes: [] };
};
const page = (w: any, box: string, name: string, no: number, val: any): Page => { const p: Page = { box, name, v: [{ no, val }], h: new Tuple([box, name]) }; w.boxes.set(box, [...(w.boxes.get(box) ?? []), p]); return p };

export const distA: Night[] = [
  {
    id: 'the-same-diary', place: 'network', storm: .5, words: ['Rung in time', 'Too late', 'Waiting'], bad: r => r.late + r.lost + r.world.clash.size,
    title: 'The same diary', job: 'Let all towers ring the same calls in the same order', need: [1, .95, .95], sizes: ['3 towers, 24 calls', '5 towers, 160 calls, the caller changes', '7 towers, 520 calls, nobody stays the caller for long'], par: 63995,
    brief: ['Lowmere is a quiet harbour city down the river, and on its hills stand seven bell towers. "All seven must ring the same calls in the same order," says Brother Ives. "Or people hear a storm warning in one street and a wedding in the next. We ring only what most towers have written down." He wears earplugs and hears every word.', 'Your file runs in every tower. Each one has a diary, me.diary, a list of lines with line.call and line.round. One tower is the caller of a round: new calls go into its diary, and it sends them to the others in pages. When most towers have a line, it may be rung. A rung line must stay the same in every tower for ever. The towers share no memory, only what is on me.', 'Pages get lost, come late, or come twice. Towers go dark and lose everything on me except me.id, me.round, me.diary and me.rung, the number of lines they have rung. Then another tower asks to be the caller, in a higher round. Yeses are counted for you, one a round from each tower, and pages from older rounds are thrown away. A caller without new calls gets a line that says "rest".'],
    calls: [
      ['TOWERS', 'free', 'How many towers there are, dark ones too. Their numbers start at 0'],
      ['may_lead(me, ask)', 'you write this', 'Tower ask.sender wants to be the caller. Return True to say yes. Its diary has ask.length lines, and the last of them is from round ask.last_round (0 if there is none)'],
      ['on_lead(me)', 'you write this', 'Most towers said yes, so you are the caller of round me.round now'],
      ['on_beat(me)', 'you write this', 'You are the caller. Called every 1,500 ticks. Send pages here'],
      ['on_page(me, page)', 'you write this', 'A page from the caller: page.start, page.before, page.lines, page.sure. Return True if your diary is now the same as his up to the end of this page, or False if the page does not fit'],
      ['on_answer(me, answer)', 'you write this', 'You are the caller. Tower answer.sender answered the page that began at answer.start: answer.fits is what it returned, answer.upto is the line where that page ended, answer.length is how long its diary is'],
      ['send(me, to, start)', '2 ticks', 'The caller sends tower `to` a page: at most 8 lines of me.diary from place start on. The rest is filled in: page.before is the round of the line just before start (0 if start is 0), page.sure is how many lines the caller has rung'],
      ['ring(me, n)', '1 tick', 'Ring the first n lines of me.diary, those that are not rung yet. It cannot be taken back'],
    ],
    driver: 'class Tower:\n    pass\n_seat([Tower() for _ in range(TOWERS)])\nwhile _next():\n    pass\n',
    start: `# me.diary is a list of lines, each with line.call and line.round.
MOST = TOWERS // 2 + 1

def may_lead(me, ask):
    return True

def on_lead(me):
    me.next = {}    # where the next page for a tower starts
    me.same = {}    # how many lines a tower has, as far as I know
    for tower in range(TOWERS):
        me.next[tower] = len(me.diary)
        me.same[tower] = 0

def on_beat(me):
    for tower in range(TOWERS):
        if tower != me.id:
            send(me, tower, me.next[tower])

def on_page(me, page):
    if page.start > len(me.diary):
        return False
    # Add the lines that I do not have yet.
    mine = len(me.diary) - page.start
    me.diary.extend(page.lines[mine:])
    ring(me, min(page.sure, len(me.diary)))
    return True

def on_answer(me, answer):
    me.next[answer.sender] = answer.length
    me.same[answer.sender] = answer.length
    me.same[me.id] = len(me.diary)
    # A line that most towers have is decided.
    counts = sorted(me.same.values())
    ring(me, min(counts[-MOST], len(me.diary)))
`,
    setup(r, w) {
      const n = [24, 160, 520][w], N = [3, 5, 7][w], g = [2200, 900, 600][w], names = shuffle(NAMES.slice(), r.rnd), calls: Call[] = Array.from({ length: n }, (_, i) => ({ h: null as any, id: i, road: Math.floor(r.rnd() * 40), text: names[i], round: -1, tower: -1, fine: -1, done: 0, at: 0 }));
      const list = [['nap'], ['cut', 'short', 'eight', 'long'], [...shuffle(['cut', 'nap', 'short', 'eight', 'long', 'eight', 'short', 'long'], r.rnd), 'eight', 'long']][w];
      const wd: any = r.world = { N, wave: w, of: [], q: [], seq: 0, calls, by: new Map(calls.map(c => [c.text, c])), next: 0, come: 1000, gap: g, truth: [], clash: new Set<number>(), lies: 0, spot: null, loss: [0, .03, .04][w], twin: [0, .06, .08][w], fine: 0, hold: false, to: null, cap: 0, strict: false, news: 'All towers are awake', trap: null, story: null, until: null, quiet: 0 };
      wd.story = fate(r, wd, list); r.total = n; r.dawn = n * g * 1.5 + list.length * 140000 + 150000;
    },
    consts: r => ({ TOWERS: r.world.N }),
    api: r => {
      const w = r.world, tower = (me: Val, f: string): Tower => w.of.find((o: Tower) => o.me === me) ?? raise('TypeError', `${f}() needs the tower itself first: ${f}(me, ...)`);
      const on: Record<string, (e: any) => void> = {
        beat: e => beat(r, e.t, e.round),
        page: e => {
          const t: Tower = w.of[e.b], c: Tower = w.of[e.a]; if (!near(c, t) || e.round < t.round) return; newer(t, e.round); calm(r, t);
          const fits = r.vm.truth(call(r, 'on_page', t, [new Host('page', { sender: e.a, round: e.round, start: e.start, before: e.before, lines: new List(e.lines.slice()), sure: e.sure })])), a = book(t), upto = e.start + e.lines.length;
          if (t.told.round === e.round && a.length < t.told.n) lie(`tower ${t.id} had told the caller of round ${e.round} that it has ${t.told.n} lines. Then an old page came again, and it rubbed some of them out`, a.length);
          if (fits) { const b = c.leads && c.round === e.round ? book(c) : null; if (b) for (let i = 0; i < upto; i++) if (says(a[i]) !== says(b[i]) || roundOf(a[i]) !== roundOf(b[i])) { lie(`tower ${t.id} said that its first ${upto} lines are the same as the caller's. But line ${i + 1} is ${a[i] ? `"${says(a[i])}"` : 'empty'}, and the caller has "${says(b[i])}"`, i); break } t.told = { round: e.round, n: Math.max(upto, t.told.round === e.round ? t.told.n : 0) } }
          wire(r, 'answer', e.b, e.a, { round: e.round, start: e.start, upto, fits, length: a.length });
        },
        answer: e => { const c: Tower = w.of[e.b]; if (near(w.of[e.a], c) && c.leads && c.round === e.round) call(r, 'on_answer', c, [new Host('answer', { sender: e.a, start: e.start, fits: e.fits, upto: e.upto, length: e.length })]) },
        ask: e => { const t: Tower = w.of[e.b]; if (!near(w.of[e.a], t) || e.round < t.round) return; newer(t, e.round); if (t.voted >= 0 && t.voted !== e.a) return; if (!r.vm.truth(call(r, 'may_lead', t, [new Host('ask', { sender: e.a, round: e.round, length: e.length, last_round: e.last })]))) return; t.voted = e.a; calm(r, t); wire(r, 'yes', e.b, e.a, { round: e.round }) },
        yes: e => { const t: Tower = w.of[e.b]; if (!near(w.of[e.a], t) || t.round !== e.round || t.leads || t.voted !== t.id) return; t.yes.add(e.a); if (t.yes.size * 2 > w.N) lead(r, t) },
        watch: () => {
          const now = r.vm.now; post(w, now + 200, 'watch');
          if (!w.until || w.until[0]() || now >= w.until[1]) { const x = w.story.next(); w.until = x.done ? [() => false, Infinity] : [x.value[0], now + x.value[1]] }
          for (const t of w.of as Tower[]) if (!t.dark && !t.leads && now >= t.quiet) { calm(r, t); t.round++; t.voted = t.id; t.yes = new Set([t.id]); const a = book(t); for (const o of w.of) if (near(o, t) && o !== t) wire(r, 'ask', t.id, o.id, { round: t.round, length: a.length, last: a.length ? roundOf(a[a.length - 1]) : 0 }) }
          const c = caller(w); w.quiet = c ? 0 : w.quiet + 200; if (c && !w.hold) w.fine += 200;
          while (!w.hold && w.next < w.calls.length && now >= w.come) { const mine = w.to?.leads && !w.to.dark && w.cap > 0; if (mine) w.cap--; else if (w.strict) break; const t: Tower | null = mine ? w.to : c; if (!t) break; give(r, order(w)!, t); w.come += 1 + gap(r, w.gap) } if (now > w.come) w.come = now;
          // A caller with only old lines may ring none of them. So it gets an empty line of its own round. In real Raft the new leader writes one itself.
          if (c && !w.hold && now > c.since + 3000) { const a = book(c); if (a.length && roundOf(a[a.length - 1]) !== c.round) a.push(new Host('line', { round: c.round, call: `rest ${c.round}` })) }
          if (c && !w.hold) for (const x of w.calls.slice(0, w.next) as Call[]) if (!x.done) { const t: Tower = w.of[x.tower]; if (!(t.leads && !t.dark && t.round === x.round)) give(r, x, c); else if (w.fine - x.fine > PATIENT && most(w, t)) { x.done = 2; r.late++; r.blame(`the call "${x.text}" waited ${PATIENT} ticks in the diary of tower ${t.id} and was not rung`); r.emit('send', { road: x.road, late: true }) } }
        },
      };
      const lie = (why: string, i: number) => { w.lies++; w.spot ??= { i, why }; r.blame(why); r.emit('crash') };
      return {
        _seat: (_v, [l]) => { w.of = l.a.map((me: Inst, i: number): Tower => { me.d.set('id', i); me.d.set('round', 0); me.d.set('rung', 0); me.d.set('diary', new List([])); return { me, id: i, dark: false, side: 0, leads: false, round: 0, voted: -1, yes: new Set(), since: 0, quiet: 9000 + Math.floor(r.rnd() * 9000), rung: 0, rang: [], told: { round: 0, n: 0 } } }); pick(r, w.of as Tower[]).quiet = 200; share(r); post(w, 0, 'watch'); return null },
        _next: nextOf(r, on),
        send: (_v, [me, to, s]) => {
          const t = tower(me, 'send'), b = int(to, 'the tower', 0, w.N - 1), a = book(t), start = Math.min(a.length, int(s, 'start', 0)); r.spend(2); if (!t.leads) raise('RuntimeError', `tower ${t.id} is not the caller, so it cannot send pages`); if (b === t.id) raise('ValueError', `tower ${b} would send a page to itself. Skip me.id`);
          wire(r, 'page', t.id, b, { round: t.round, start, before: start ? roundOf(a[start - 1]) : 0, lines: a.slice(start, start + PAGE), sure: t.rung }); return null;
        },
        ring: (_v, [me, k]) => {
          const t = tower(me, 'ring'), a = book(t), n = int(k, 'the number of lines', 0); r.spend(1); if (n > a.length) raise('ValueError', `tower ${t.id} cannot ring ${n} lines. Its diary has only ${a.length}`);
          for (; t.rung < n; t.rung++) {
            const i = t.rung, x = a[i]; roundOf(x); t.rang[i] = says(x); if (w.truth[i] === undefined) { w.truth[i] = x; const c: Call | undefined = w.by.get(says(x)); if (c && !c.done) { c.done = 1; r.good++; r.emit('send', { road: c.road, late: false }) } }
            else if (says(w.truth[i]) !== says(x) && !w.clash.has(i)) fault(r, i, `line ${i + 1} was rung as "${says(w.truth[i])}" (round ${roundOf(w.truth[i])}) before, and now tower ${t.id} rang "${says(x)}" (round ${roundOf(x)}) there`)
          } me.d.set('rung', t.rung); return null;
        },
      };
    },
    judge: r => { const w = r.world, mute = w.of.find((o: Tower) => !o.dark && o.rung < w.truth.length / 2); return w.clash.size ? `${w.clash.size} line${w.clash.size === 1 ? ' was' : 's were'} not rung the same in all towers` : w.lies ? `${w.lies} answers of the towers were not true` : w.quiet > 40000 ? 'no tower got enough yeses to be the caller' : mute ? `tower ${mute.id} rang only ${mute.rung} of ${w.truth.length} lines` : '' },
    view: r => {
      const w = r.world; if (!w.of.length) return []; const seen = (o: Tower): Val[] => { const l = o.me.d.get('diary'); return l instanceof List ? l.a : [] }; const c = caller(w), best: Val[] = c ? seen(c) : [], len = Math.max(...w.of.map((o: Tower) => seen(o).length)), W = 40, from = Math.max(0, w.spot ? Math.min(w.spot.i - 20, len - W) : len - W), v: number[] = [];
      for (const o of w.of as Tower[]) { const a = seen(o); for (let i = from; i < from + W; i++) v.push(i >= a.length ? 0 : w.clash.has(i) || w.spot?.i === i ? 3 : c && says(a[i]) !== says(best[i]) ? 2 : i < o.rung ? 4 : 1) }
      const p: Panel[] = [{ kind: 'grid', label: `Lines ${from + 1}-${from + W} by tower. Blue: rung. Grey: written. Yellow: not as the caller's. Red: wrong`, w: W, v }, { kind: 'cells', label: w.news, v: w.of.map((o: Tower) => o.dark ? 'dark' : o.leads ? `calls ${o.round}` : `round ${o.round}`), mark: w.of.flatMap((o: Tower, i: number) => o.leads ? [i] : []), dim: w.of.flatMap((o: Tower, i: number) => o.dark ? [i] : []) }];
      if (w.spot) { const i = w.spot.i, now = [...new Set(w.of.map((o: Tower) => seen(o)[i]).filter(Boolean).map((x: Val) => `${says(x)} (round ${(x as Host).at?.round})`))].slice(0, 2).join(', '); p.push({ kind: 'cells', label: `Line ${i + 1} went wrong first. What each bell rang. Diaries now: ${now}`, v: w.of.map((o: Tower) => o.rang[i] ?? null), bad: w.of.flatMap((o: Tower, k: number) => o.rang[i] !== undefined && o.rang[i] !== says(seen(o)[i]) ? [k] : []) }) }
      return p;
    },
    hints: ['Look at the diaries when the caller changes. The old caller wrote lines that no other tower has. The new caller writes different lines in the same places, and your on_page() only looks at how many lines there are.', 'A page says which round the line before it has. If your own line there is from another round, does the page fit? And before a tower says yes to a new caller: how can it be sure that this one knows every line that was rung?', 'Refuse a page that does not fit, and let the caller try again one line further back, until both diaries agree. Rub out lines only from the first one that is really different, because an old page may come again. Say yes only to a diary whose last line is from a later round than yours, or from the same round and at least as long. One case is left. A line from an older round can be on most diaries and still be replaced. Watch what the board says about the round of the line that went wrong.', 'def on_page(me, page):\n    if page.start > len(me.diary):\n        return False\n    if page.start > 0 and ...:        # look at page.before\n        return False\n    for i, line in enumerate(page.lines, page.start):\n        ...                           # keep equal lines, replace from the first different one\n    ring(me, min(page.sure, page.start + len(page.lines)))\n    return True\n\ndef on_answer(me, answer):\n    if not answer.fits:\n        # this tower: one line further back next time, but never below 0\n        ...\n        return\n    # n = how many lines most towers have, for certain\n    if n > 0 and me.diary[n - 1].round == ...:\n        ring(me, n)'],
    card: { name: 'Raft log replication', plain: 'The leader sends each entry together with the term of the entry before it. A follower that disagrees refuses, and the leader goes back until the two logs meet. An entry is committed when most logs hold it and it belongs to the term of the leader who counts.', work: 'etcd (under every Kubernetes cluster), Consul, CockroachDB and TiKV replicate their data like this. The line that got rung and then replaced is Figure 8 of the Raft paper. It is the reason for the rule about the own term. In real Raft the new leader writes the empty entry itself, terms, votes and lines are on disk before the answer goes out, and a follower gives a hint how far to go back.', practise: 'Read Figure 2 and Figure 8 of the Raft paper with your code next to it. Then name the line of your program for each box in Figure 2.', say: 'A line is on three of five logs. Why can it still disappear, and what makes it safe?', twist: 'After a year the diary has a million lines. A tower that was dark for a month comes back. How do you help it without sending all of them, and what may you throw away?' },
    found: ['Seven bells, one tune. In the harbour a window opens, and somebody sets their watch. "They were four minutes apart for years," says Brother Ives. "People had a favourite."', 'In the oldest diary a line was rubbed out and written again, very small. Next to it stands: "It was never rung. So it never happened."'],
  },
  {
    id: 'old-key', place: 'office', storm: .3, words: ['In the book', 'Late or wiped out', 'Still at work'], bad: r => r.late + r.lost,
    title: 'The old key', job: 'Lose no stroke, even when a ringer sleeps', need: [1, .95, .95], sizes: ['2 bells, 16 ringers, all awake', '4 bells, 160 ringers, some fall asleep', '8 bells, 700 ringers, many sleep, and the desk forgets'], par: 13800,
    brief: ['Each bell has a book with one number in it: how many strokes it has rung in its life. After work a ringer goes to the key desk, takes the key of the bell, reads the book on the shelf, walks up, counts his strokes, and writes the new total. One key for each bell, so nobody can write over the work of another. "That was the idea," says Brother Ives.', 'But it is warm in the towers, and ringers fall asleep with the key in their pocket. Some never come back to the desk. Some notes with a new total go astray and arrive hours later. A ringer who wakes up does not know that he slept. He just goes on.', 'You write the rules for two houses that share no memory: the desk, which gives out keys, and the shelf, which keeps the books. The shelf knows only what the notes say. The totals must include the strokes of every ringer whose note was accepted, and each ringer must be finished about 30,000 ticks after he came. And now and then the desk forgets everything, except desk.paper.'],
    calls: [
      ['open_desk(desk)', 'you write this', 'The key desk opens. Called at the start, and again after the desk has forgotten everything. Only the dict desk.paper is never forgotten'],
      ['on_ask(desk, ask)', 'you write this', 'ask.ringer wants the key of ask.bell. Return a number to print on the key, or None for not now. After a None he asks again in 500 ticks'],
      ['on_renew(desk, key)', 'you write this', 'A ringer at work says every 400 ticks that he is still there: key.bell, key.ringer, key.number. Return True, or False if the key is no longer his'],
      ['on_return(desk, key)', 'you write this', 'A key comes back'],
      ['open_shelf(shelf)', 'you write this', 'The shelf with the books opens, once'],
      ['on_read(shelf, note)', 'you write this', 'note.ringer wants to read the book of note.bell. His key has note.number. Return True to let him, or False to send him back to the desk'],
      ['on_write(shelf, note)', 'you write this', 'note.ringer wants to put a new total in the book of note.bell. Same fields. Return True to let him, or False to send him back to the desk'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    driver: 'class Desk:\n    pass\nclass Shelf:\n    pass\n_seat(Desk(), Shelf())\nwhile _next():\n    pass\n',
    start: `TIME = 1500    # a key that nobody renews is free again after this

def open_desk(desk):
    desk.keys = {}    # bell -> (ringer, until)

def on_ask(desk, ask):
    key = desk.keys.get(ask.bell)
    if key and clock() < key[1]:
        return None
    desk.keys[ask.bell] = (ask.ringer, clock() + TIME)
    return 1    # the number on the key. Does anybody read it?

def on_renew(desk, key):
    desk.keys[key.bell] = (key.ringer, clock() + TIME)
    return True

def on_return(desk, key):
    desk.keys.pop(key.bell, None)

def open_shelf(shelf):
    pass

def on_read(shelf, note):
    return True

def on_write(shelf, note):
    return True
`,
    setup(r, w) {
      const n = [16, 160, 700][w], B = [2, 4, 8][w], g = [2400, 1050, 560][w], names = shuffle(NAMES.slice(), r.rnd), jobs: Ringer[] = []; let t = 200;
      for (let i = 0; i < n; i++) { jobs.push({ id: i, name: names[i], bell: Math.floor(r.rnd() * B), add: 1 + Math.floor(r.rnd() * 9), at: t, due: t + SLACK, road: Math.floor(r.rnd() * 40), turn: 0, no: 0, read: 0, base: 0, busy: false, rec: null, done: 0 }); t += 1 + gap(r, g) }
      r.world = { wave: w, B, q: [], seq: 0, jobs, names, spare: n, nap: [0, .1, .13][w], slow: [0, .06, .08][w], dies: [0, .02, .03][w], books: Array.from({ length: B }, () => ({ total: 0, log: [] as { j: Ringer; total: number; gone: boolean }[], keys: [] as KeyRec[], wait: 0 })), wiped: 0, spot: null, show: 0, storms: 0, news: 'Everybody is awake', sent: 0 };
      for (const j of jobs) post(r.world, j.at, 'ask', { j, turn: 0 }); for (let i = 0; i < [0, 1, 4][w]; i++) post(r.world, t * (i + .5) / [0, 1, 4][w], 'forget'); r.total = n; r.dawn = t + 60000;
    },
    api: r => {
      const w = r.world, note = (kind: string, j: Ringer, no: number) => new Host(kind, { ringer: j.name, bell: BELLS[j.bell], number: no }), say = (f: string, a: Val[]) => ask(r, f, a, 'the desk and the shelf', KEEP);
      const back = (j: Ringer, wait: number) => { j.turn++; j.busy = false; if (!j.done) post(w, r.vm.now + wait, 'ask', { j, turn: j.turn }) };
      const live = (e: any) => !e.j.done && e.turn === e.j.turn;
      const forget = () => { for (const k of [...w.desk.d.keys()]) if (k !== 'paper') w.desk.d.delete(k); if (!(w.desk.d.get('paper') instanceof Dict)) w.desk.d.set('paper', new Dict()); say('open_desk', [w.desk]) };
      const on: Record<string, (e: any) => void> = {
        forget: () => { w.news = 'The desk forgot all but desk.paper'; w.storms++; r.emit('strike'); forget() },
        ask: e => {
          const j: Ringer = e.j; if (!live(e)) return; const v = say('on_ask', [w.desk, new Host('ask', { ringer: j.name, bell: BELLS[j.bell] })]); if (v === null || v === undefined || v === false) { post(w, r.vm.now + 500, 'ask', e); return }
          j.no = int(v, 'the number that on_ask() returns', 0, 2 ** 53); const b = w.books[j.bell]; j.rec = { no: j.no, name: j.name, seg: [] }; b.keys.push(j.rec); if (b.keys.length > 40 && w.spot?.bell !== j.bell) b.keys.shift(); seg(r, j, 4); w.show = w.spot ? w.spot.bell : j.bell; r.emit('knock'); post(w, r.vm.now + walk(r), 'read', { j, turn: j.turn });
        },
        read: e => {
          const j: Ringer = e.j; if (!live(e)) return; if (!r.vm.truth(say('on_read', [w.shelf, note('note', j, j.no)]))) { w.sent++; seg(r, j, 0); post(w, r.vm.now + walk(r), 'return', { j, no: j.no }); back(j, 300 + 150 * Math.min(j.turn, 8) + walk(r)); return }
          const b = w.books[j.bell]; j.read = b.total; j.base = b.log.length; const work = 700 + Math.floor(r.rnd() * 600), end = r.vm.now + work, u = r.rnd(); j.busy = true; post(w, r.vm.now + 400, 'renew', e);
          if (u < w.dies) { post(w, r.vm.now + r.rnd() * work, 'sleep', { j, turn: j.turn, long: 0 }) } else if (u < w.dies + w.nap) post(w, r.vm.now + r.rnd() * work, 'sleep', { j, turn: j.turn, long: 2500 + Math.floor(r.rnd() * 5000), rest: Math.floor(r.rnd() * 400) }); else post(w, end, 'send', e);
        },
        sleep: e => { const j: Ringer = e.j; if (!live(e)) return; j.busy = false; seg(r, j, 5); r.emit('dark', { road: j.road }); w.news = `${j.name} fell asleep with the key of ${BELLS[j.bell]}`;
          // Nobody wakes him: after a while a friend takes the job, with a new key.
          if (!e.long) { post(w, r.vm.now + 6000, 'friend', e); return } post(w, r.vm.now + e.long, 'wake', e) },
        friend: e => { const j: Ringer = e.j; if (!live(e)) return; seg(r, j, 0); j.rec = null; j.name = w.names[w.spare++ % w.names.length]; j.due = Math.max(j.due, r.vm.now + SLACK); back(j, 0) },
        wake: e => { const j: Ringer = e.j; if (!live(e)) return; seg(r, j, 4); r.emit('light', { road: j.road }); w.news = `${j.name} woke up and just goes on`; post(w, r.vm.now + e.rest, 'send', e) },
        renew: e => { const j: Ringer = e.j; if (!live(e) || !j.busy) return; if (r.vm.truth(say('on_renew', [w.desk, note('key', j, j.no)]))) { post(w, r.vm.now + 400, 'renew', e); return } seg(r, j, 0); back(j, walk(r)) },
        send: e => { const j: Ringer = e.j; if (!live(e)) return; j.busy = false; seg(r, j, 1); post(w, r.vm.now + (r.rnd() < w.slow ? 2500 + r.rnd() * 5000 : walk(r)), 'write', e) },
        return: e => { say('on_return', [w.desk, note('key', e.j, e.no)]) },
        write: e => {
          const j: Ringer = e.j; if (!live(e)) return; const b = w.books[j.bell]; const yes = r.vm.truth(say('on_write', [w.shelf, note('note', j, j.no)])); post(w, r.vm.now + walk(r), 'return', { j, no: j.no });
          if (!yes) { w.sent++; seg(r, j, 0); back(j, 300 + 150 * Math.min(j.turn, 8) + walk(r)); return }
          const gone = b.log.slice(j.base).filter((x: any) => !x.gone); for (const x of gone) { x.gone = true; w.wiped++; if (x.j.done === 1) { r.good--; r.lost++ } else if (x.j.done === 2) { r.late--; r.lost++ } x.j.done = 3; r.emit('lost', { road: x.j.road }) }
          if (gone.length) { const x = gone[0].j; w.spot ??= { bell: j.bell, t: r.vm.now, a: j.name, b: x.name, i: b.log.length }; r.blame(`${j.name} (key ${j.no}) had read ${j.read} in the book of ${BELLS[j.bell]}. Then ${x.name} (key ${x.no}) wrote ${gone[0].total}. ${j.name} did not know it and wrote ${j.read + j.add} over it, so ${x.add} strokes are gone`) }
          b.total = j.read + j.add; b.log.push({ j, total: b.total, gone: false }); seg(r, j, gone.length ? 3 : 2); j.rec!.seg.push({ t: r.vm.now + COL, s: 0 });
          if (r.vm.now > j.due) { j.done = 2; r.late++; r.blame(`${j.name} waited too long for the key of ${BELLS[j.bell]}`) } else { j.done = 1; r.good++ } r.emit('send', { road: j.road, late: j.done === 2 });
        },
      };
      return {
        _seat: (_v, [d, s]) => { w.desk = d; w.shelf = s; share(r); forget(); say('open_shelf', [s]); return null },
        _next: nextOf(r, on), clock: vm => vm.now,
      };
    },
    judge: r => { const n = r.world.wiped; return n ? `the work of ${n} ringer${n === 1 ? '' : 's'} was wiped out` : '' },
    view: r => {
      const w = r.world, s = w.spot, k = s ? s.bell : w.show, b = w.books[k], W = 44, t1 = s ? Math.min(r.vm.now, s.t + COL * 8) : r.vm.now, t0 = t1 - W * COL, rows: KeyRec[] = b.keys.filter((x: KeyRec) => x.seg.length && x.seg[0].t < t1 && (x.seg[x.seg.length - 1].s !== 0 || x.seg[x.seg.length - 1].t > t0)).slice(-7), v: number[] = [];
      for (const x of rows) for (let i = 0; i < W; i++) { const a = t0 + i * COL, e = a + COL; let c = 0; for (const [q, g] of x.seg.entries()) if (g.t < e && (x.seg[q + 1]?.t ?? t1) > a) c = c === 3 ? 3 : g.s || c; v.push(c) }
      const log = s ? b.log.slice(Math.max(0, s.i - 10), s.i + 4) : b.log.slice(-14), wait = w.books.map((_: any, i: number) => w.jobs.filter((j: Ringer) => !j.done && j.at <= r.vm.now && j.bell === i).length);
      const p: Panel[] = [{ kind: 'grid', label: `Keys of ${BELLS[k]}. Blue: works. Dark: sleeps. Grey: note sent. Yellow: wrote. Red: wiped others`, w: W, v: v.length ? v : Array(W).fill(0) },
        { kind: 'cells', label: s ? `Book of ${BELLS[k]} at that time. ${s.a} wrote over ${s.b}. Cross: strokes that are gone` : `Book of ${BELLS[k]}, now ${b.total}. Totals as they were written`, v: log.map((x: any) => x.total), bad: log.flatMap((x: any, i: number) => x.gone ? [i] : []) },
        { kind: 'bars', label: `Not finished, by bell. Shelf sent back: ${w.sent}. ${w.news}`, v: wait, names: BELLS.slice(0, w.B), max: Math.max(8, ...wait) }];
      return p;
    },
    hints: ['Look at the rows on the board. One ringer sleeps, his key runs out, the next one gets a key and reads the book. Then the first one wakes and writes. The desk did nothing wrong. Who could have stopped him?', 'A longer time on the key only moves the problem, and the others wait. Only the shelf sees the late note. What could be on the key that lets the shelf see which of two keys is older, without asking the desk?', 'Every new key gets a higher number. The shelf remembers the highest number it has seen for each book and refuses every lower one. Think about when the shelf sees a new number for the first time: is it early enough if you look only at writing? The numbers must also go on rising after the desk has forgotten everything.', 'def on_ask(desk, ask):\n    # not now, if the key is out and its time is not over\n    desk.paper["last"] = ...          # never starts again from 1\n    desk.keys[ask.bell] = (number, clock() + TIME)\n    return number\n\ndef newest(shelf, note):\n    if note.number < ...:\n        return False\n    shelf.highest[note.bell] = note.number\n    return True\n\ndef on_read(shelf, note):\n    ...\n\ndef on_write(shelf, note):\n    ...'],
    card: { name: 'Leases and fencing tokens', plain: 'A lock with a time limit cannot promise that only one worker acts, because a worker can pause after it has looked at the clock. So each lock carries a rising number, and the storage refuses any number lower than the highest it has seen.', work: 'A process can stop for seconds: garbage collection, a virtual machine that is moved, a slow disk. HDFS name nodes, Kafka controllers and Raft leaders all use a rising number (epoch, term) against old leaders that wake up. ZooKeeper and etcd give you such a number with each lock. A plain lock in Redis does not, and the leader election of Kubernetes controllers does not fence either: for a moment two can act. Many texts check the number only when writing. That is enough if a write does not depend on an earlier read. Here it does, so the read must show the number too.', practise: 'SQLite: a table with total and token. Write the update as UPDATE book SET total = ?, token = ? WHERE bell = ? AND token <= ?, look at the number of changed rows, and play the sleeper by hand in two windows.', say: 'Your lock runs out after 30 seconds, and a worker pauses for 40. What goes wrong, and which part of the system can prevent it?', twist: 'The storage is an old file server that cannot compare numbers. What is the best you can still promise? And could the shelf do without the numbers, if it only let the last reader write?' },
    found: ['The totals are right, all eight. A ringer called at noon to say that he had overslept. "We know," says Brother Ives. "The shelf told us."', 'At the bottom of the key box lies a key without a number. Its tag says "do not lose". Nobody knows which door it opens.'],
  },
  {
    id: 'what-came-before', place: 'ridge', storm: .2, words: ['Judged right', 'Wrong or late', 'Still to come'], bad: r => r.late + r.lost,
    title: 'What came before', job: 'Find out which text is newer, and which two never met', need: [1, .97, .97], sizes: ['3 towers, clocks that agree', '5 towers, clocks that do not', '7 towers, bad clocks, slow wires'], par: 12318,
    brief: ['Every tower has the same boards for news: the tide, the ferry, the market. People change a text at the tower where they are, and the wires carry it to the others. A wire can take a moment or an hour, and texts pass each other on the way. "On Tuesday the ferry left at six and also did not leave," says Brother Ives. "Both were on the board. Both were signed."', 'When a text comes in and another one hangs there, the tower asks you which is newer. A text is newer if its writer had read the other one, directly or through a text that replaced it. If neither writer had read the other, nobody knows better: both stay up until a person has read both and writes a new one. To drop one of them without a word is the worst mistake.', 'You decide what goes over the wire with a text: its stamp. The towers have only the stamps: no common memory, no common clock, and nothing that your functions keep between two calls. Your three functions make a stamp, compare two stamps, and give each stamp a key for the book. Answer within 8,000 ticks.'],
    calls: [
      ['TOWERS', 'free', 'How many towers there are. Their numbers start at 0'],
      ['stamp(tower, seen)', 'you write this', 'Somebody at this tower writes a new text on a board. seen is a list with the stamps of all texts that hang there now, and the writer has read every one. It can be empty, or hold more than one. Return the stamp for the new text: numbers, texts, lists, tuples, sets or dicts. A stamp with up to 20 values travels free. Each value above 20 costs 1 tick for every tower that it is sent to'],
      ['compare(mine, new)', 'you write this', 'A text with stamp new has come over the wire. A text with stamp mine hangs on the same board. Return "newer" if the writer of the new one had read mine, "older" if it is the other way round, "both" if neither had read the other. Texts that a text replaced count as read too'],
      ['key(stamp)', 'you write this', 'Every board has a book of all its texts, sorted by key. A text must come after all texts that its writer had read, and no two texts of one board may have the same key. Return a number, a text or a tuple'],
      ['clock(tower)', 'free', 'What the clock of a tower says now. Nobody has set these clocks for years'],
    ],
    driver: '_seat()\nwhile _next():\n    if _writes():\n        _stamped(stamp(*_who()))\n        _keyed(key(_what()))\n    else:\n        while _more():\n            _judged(compare(*_pair()))\n',
    start: `# Every text gets the time when it was written.
def stamp(tower, seen):
    return (clock(tower), tower)

def compare(mine, new):
    if new > mine:
        return "newer"
    return "older"

def key(stamp):
    return stamp
`,
    setup(r, w) {
      const n = [12, 110, 620][w], N = [3, 5, 7][w], P = [2, 3, 3][w], per = [1500, 1100, 900][w], all: Text[] = [], steps: Step[] = [], wires: { at: number; x: Text; tower: number }[] = [], hang: Text[][][] = Array.from({ length: N }, () => Array.from({ length: P }, () => []));
      const arrive = (upTo: number) => { wires.sort((a, b) => a.at - b.at); while (wires.length && wires[0].at <= upTo) { const e = wires.shift()!, h = hang[e.tower][e.x.place]; if (h.length) steps.push({ at: e.at, kind: 1, x: e.x, tower: e.tower, mine: h.map(m => m.id) }); if (h.some(m => m === e.x || m.read.has(e.x.id))) continue; hang[e.tower][e.x.place] = [...h.filter(m => !e.x.read.has(m.id)), e.x] } };
      let t = 300; for (let i = 0; i < n; i++) {
        arrive(t); const tower = Math.floor(r.rnd() * N), place = Math.floor(r.rnd() * P), h = hang[tower][place], x: Text = { id: i, tower, place, at: t, seen: h.map(m => m.id), read: new Set(h.flatMap(m => [m.id, ...m.read])), stamp: null, key: null };
        all.push(x); steps.push({ at: t, kind: 0, x, tower, mine: [] }); hang[tower][place] = [x];
        for (let u = 0; u < N; u++) if (u !== tower) { const slow = r.rnd() < [0, .15, .15][w], d = 150 + r.rnd() * [300, 1200, 1500][w] + (slow ? 2000 + r.rnd() * 6000 : 0); wires.push({ at: Math.round(t + d), x, tower: u }); if (r.rnd() < [0, .05, .05][w]) wires.push({ at: Math.round(t + d + r.rnd() * 4000), x, tower: u }) }
        t += Math.round(per * (.3 + r.rnd() * 1.4)); }
      arrive(Infinity); r.world = { N, P, all, steps, i: -1, j: 0, off: Array.from({ length: N }, () => w ? Math.floor((r.rnd() - .5) * [0, 6000, 9000][w]) + 5000 : 0), rate: Array.from({ length: N }, () => w ? .97 + r.rnd() * .06 : 1), bad: [0, 0, 0, 0, 0], wrong: 0, spot: null, now: null, keys: new Map<string, number>(), ok: true, says: null }; r.total = steps.length; r.dawn = t + 60000;
    },
    consts: r => ({ TOWERS: r.world.N }),
    api: r => {
      const w = r.world, step = (): Step => w.steps[w.i], fail = (kind: number, why: string, a: number, b: number, said: string, truth: string) => { w.ok = false; w.wrong++; w.bad[kind]++; w.spot ??= { a, b, said, truth }; r.blame(why); r.emit('crash') };
      const end = () => { const s = step(), late = r.vm.now > s.at + 8000; if (!w.ok) { r.lost++; r.emit('lost', { road: s.x.tower * 5 }) } else if (late) { r.late++; r.blame(`the towers waited ${r.vm.now - s.at} ticks for a judgement`); r.emit('send', { road: s.x.tower * 5, late }) } else { r.good++; r.emit(s.kind ? 'link' : 'send', { road: s.x.tower * 5, n: s.tower * 5, late: false }) } w.ok = true };
      const where = (x: Text) => `text ${x.id + 1} (tower ${x.tower})`, guard = () => { const why = leak(r); if (why) raise('RuntimeError', `the towers share no memory, but your code ${why}. Everything a tower may know about a text is in its stamp`) };
      return {
        _seat: () => { share(r); return null }, clock: (vm, [t]) => { const i = int(t, 'the tower', 0, w.N - 1); return Math.round(vm.now * w.rate[i]) + w.off[i] },
        _next: vm => { if (r.left <= 0 || w.i + 1 >= w.steps.length) return false; w.i++; w.j = 0; const s = step(); if (s.at > vm.now) { r.waited += s.at - vm.now; vm.sleep(s.at - vm.now) } w.now = { a: s.kind ? s.mine[0] : -1, b: s.x.id, said: '', truth: '' }; return true },
        _writes: () => step().kind === 0, _more: () => w.j < step().mine.length,
        _who: () => { const s = step(); return new Tuple([s.tower, new List(s.x.seen.map(i => wired(w.all[i].stamp).v))]) },
        _stamped: (_v, [x]) => { guard(); const c = wired(x), s = step(); s.x.stamp = c.v; if (c.n > 20) r.spend((c.n - 20) * (w.N - 1)); return null },
        _what: () => wired(step().x.stamp).v,
        _keyed: (vm, [k]) => {
          guard(); const x = step().x; if (k === null || k === undefined) raise('TypeError', 'key() returned nothing. Return a number, a text or a tuple'); if (typeof k !== 'number' && typeof k !== 'string' && !(k instanceof Flt) && !(k instanceof Tuple)) raise('TypeError', `key() must return a number, a text or a tuple, not ${typeName(k)}`); x.key = k; const name = x.place + vm.repr(k), twin = w.keys.get(name);
          if (twin !== undefined) fail(4, `${where(w.all[twin])} and ${where(x)} have the same key ${name.slice(1, 30)}. Each tower would put them in the book in its own order`, twin, x.id, 'the same key', 'two different keys'); else { w.keys.set(name, x.id); const p = x.seen.find(i => !vm.lt(w.all[i].key, k)); if (p !== undefined) fail(4, `the writer of ${where(x)} had read ${where(w.all[p])}, but its key is not higher. In the book the answer would come before the question`, p, x.id, 'a lower key', 'a higher key') } end(); return null;
        },
        _pair: () => { const s = step(); return new Tuple([wired(w.all[s.mine[w.j]].stamp).v, wired(s.x.stamp).v]) },
        _judged: (vm, [v]) => {
          guard(); const s = step(), m: Text = w.all[s.mine[w.j++]], x = s.x; if (typeof v !== 'string' || !VERDICTS.includes(v)) raise('ValueError', `compare() must return "newer", "older" or "both", not ${vm.repr(v ?? null).slice(0, 40)}`);
          const truth = x.read.has(m.id) ? 'newer' : m === x || m.read.has(x.id) ? 'older' : 'both'; w.now = { a: m.id, b: x.id, said: v, truth };
          if (m !== x && v !== truth) fail(truth === 'both' ? 2 : v === 'both' ? 3 : truth === 'older' ? 0 : 1, truth === 'both' ? `the writers of ${where(m)} and ${where(x)} had not read each other. compare() said "${v}", so one text was lost and nobody was told` : v === 'both' ? `${where(truth === 'newer' ? x : m)} was written by somebody who had read ${where(truth === 'newer' ? m : x)}. compare() said "both", so people were asked about nothing` : `${where(truth === 'newer' ? x : m)} was written by somebody who had read ${where(truth === 'newer' ? m : x)}. compare() took the old one`, m.id, x.id, v, truth);
          if (w.j >= s.mine.length) end(); return null;
        },
      };
    },
    judge: r => { const b = r.world.bad, k = b.indexOf(Math.max(...b)); return r.world.wrong ? `${r.world.wrong} wrong. Most often: ${KINDS[k]}` : '' },
    view: r => {
      const w = r.world, q = w.spot ?? w.now; if (!q) return []; const b: Text = w.all[q.b], a: Text | null = q.a >= 0 ? w.all[q.a] : null, last = Math.max(q.a, q.b), L: Text[] = w.all.filter((x: Text) => x.place === b.place && x.id <= last).slice(-22), pos = new Map(L.map((x, i) => [x.id, i])), hi = a && a.read.has(b.id) ? a : b;
      const nodes = L.map((x, i) => ({ x: .04 + .92 * i / Math.max(8, L.length - 1), y: .08 + .84 * x.tower / Math.max(1, w.N - 1), name: String(x.id + 1), s: (x === a || x === b ? (w.spot ? 3 : 2) : hi.read.has(x.id) ? 4 : 1) as 1 }));
      const edges = L.flatMap(x => x.seen.filter(i => pos.has(i)).map(i => ({ a: pos.get(i)!, b: pos.get(x.id)!, s: (x === hi || hi.read.has(x.id) ? 4 : 1) as 1 })));
      const show = (x: Text | null) => x && x.stamp !== null ? r.vm.repr(x.stamp).slice(0, 26) : '-';
      return [{ kind: 'graph', label: `Texts of one board, a row a tower. Blue: all that writer ${hi.id + 1} had read. ${w.spot ? 'Red: judged wrong first' : 'Yellow: judged now'}`, nodes, edges },
        { kind: 'cells', label: `Stamps of ${a ? `text ${a.id + 1} and ` : ''}text ${b.id + 1}${q.said ? `. You said: ${q.said}. True: ${q.truth}` : ''}`, v: a ? [show(a), show(b)] : [show(b)], bad: w.spot ? [0, 1] : [] },
        { kind: 'bars', label: 'What went wrong so far', v: w.bad.slice(), names: KINDS, max: Math.max(10, ...w.bad), bad: [0, 1, 2, 3, 4] }];
    },
    hints: ['Look at the clocks. print(clock(0), clock(1)) shows that they do not agree. And even with perfect clocks, a later time only says that somebody wrote later. It does not say that they had read the other text.', 'One number that grows with every text puts everything in a row. But two texts that never met do not stand in a row. What must a stamp hold, so that you can see that something was not read?', 'A list of all texts that were read is always right, but it grows all night. Now think of one tower. Its texts are numbered 1, 2, 3 and so on, and whoever has read its number 5 has read 1 to 4 as well. So one number for each tower is enough. A writer who has read two texts knows the higher number of both, tower by tower.', 'def stamp(tower, seen):\n    counts = [0] * TOWERS\n    for old in seen:\n        counts = ...              # tower by tower, the higher one\n    counts[tower] += 1\n    return tuple(counts)\n\ndef compare(mine, new):\n    if ...:                       # new has at least as much from every tower\n        return "newer"\n    if ...:\n        return "older"\n    return "both"\n\ndef key(stamp):\n    # must grow with everything that was read. What breaks a tie?\n    ...'],
    card: { name: 'Vector clocks, and what a Lamport clock cannot see', plain: 'A Lamport clock is one number, higher than all that was read. It gives a fair order, but it cannot tell "later" from "never met". A vector clock keeps one number for each writer. If neither vector covers the other, the two changes happened without knowing of each other: a conflict.', work: 'Amazon Dynamo gave both versions of a shopping cart to the client, and Riak works with the same idea. Cassandra simply keeps the text with the latest time, so one of two changes at the same moment is lost without a word. Git finds a conflict in the same way as you: neither commit is behind the other. Strictly, a vector that belongs to one object is called a version vector. A vector clock counts all events of a process.', practise: 'In Git, make two branches from one commit and change the same line in both. Run git merge-base --is-ancestor A B in both directions, look at the exit codes, and match them with newer, older and both.', say: 'Two servers change the same record in the same second. How do you find out whether one of them saw the change of the other, and why is the time not enough?', twist: 'Phones write, not towers. There are a million of them, and each one would need a place in the vector. Who should do the counting instead?' },
    found: ['On the ferry board hang two texts, side by side, and under them a line in chalk: "Read both. The ferry leaves at seven." It left at seven.', 'The clock of the third tower is nine minutes fast. Nobody will let you set it. "It is the only one that gets the baker here on time," says Brother Ives.'],
  },
  {
    id: 'both-off-duty', place: 'office', storm: .5, words: ['Done', 'Late or against a rule', 'Not done yet'], bad: r => r.late + r.lost,
    title: 'Both off duty', job: 'Let many people change one book at the same time', need: [1, .93, .93], sizes: ['16 visitors, one after another', '160 visitors, some at the same time', '900 visitors, a crowd, and 8 of them close the week'], par: 9815,
    brief: ['The house book of the towers lies in drawers. There are three rules. In every town somebody is always on duty. Strokes that were counted are never lost. And a practice room belongs to one group at an hour. Every visitor knows the rules and keeps them. Last week there was nobody on duty in two towns.', 'It works like this. A visitor gets a copy of the whole book as it is at that moment. He reads his pages, thinks, and writes down what he wants to change. Then he comes to you, and on_finish(visit) says True or False. Meanwhile other visitors do the same with copies of their own. If you send him back, he takes a new copy and decides again.', 'The book must look as if the visitors had come one after another, in some order. And nobody may wait too long: about 10,000 ticks for most people, 16,000 for somebody who reads half the book. That is also true for the few who close the week. They read the strokes of all ringers, add them to the great total, and set every page to 0. If most of them are too late, the night is lost.'],
    calls: [
      ['on_finish(visit)', 'you write this', 'A visitor is ready. Return True to put his changes in the book, or False to send him back. Then he takes a new copy and starts again at once'],
      ['visit.id, visit.back', 'part of visit', 'His number, which stays the same when he comes again, and how often you have sent him back'],
      ['visit.saw', 'part of visit', 'How many visits with changes were in the book when he took his copy'],
      ['count()', 'free', 'How many are in the book now. If you let this visit in and it changes something, it gets number count() + 1'],
      ['visit.read', 'part of visit', 'A list of the pages that he looked at in his copy. A page is a pair (drawer, name), for example ("duty in Tarn", "Ada")'],
      ['visit.wrote', 'part of visit', 'A list of the pages that he wants to change or to add. Empty if he only reads'],
      ['visit.searched', 'part of visit', 'A list of the drawers that he searched, for example ("room 2, day 5"). He knows then which pages are in this drawer, and also what is not in it'],
      ['visit.does', 'part of visit', '"goes home", "comes on duty", "adds strokes", "takes a room", "closes the week" or "only reads"'],
    ],
    driver: 'while _next():\n    if _ready():\n        _told(on_finish(_visit()))\n',
    start: `# Everybody follows the rules, so everybody may come in.
def on_finish(visit):
    return True
`,
    setup(r, w) {
      const n = [16, 160, 900][w], g = [2600, 330, 250][w], T = [2, 4, 6][w], R = 4, names = shuffle(NAMES.slice(), r.rnd), towns = shuffle(VILLAGES.filter(v => v.length < 9), r.rnd).slice(0, T), wd: any = r.world = { wave: w, boxes: new Map<string, Page[]>(), names, spare: 200, q: [], seq: 0, no: 0, visits: [] as Visit[], cur: null, broke: 0, by: [0, 0, 0], spot: null, show: '', back: 0, busy: new Set<string>(), report: [] as Page[], sum: null as any, week: [0, 0], last: null };
      for (const [i, v] of towns.entries()) for (let k = 0; k < R; k++) page(wd, `duty in ${v}`, names[i * R + k], 0, k < 3 ? 'on' : 'off'); const B = [3, 10, 16][w]; for (let i = 0; i < B; i++) wd.report.push(page(wd, 'strokes', names[100 + i], 0, 20 + Math.floor(r.rnd() * 60))); wd.sum = page(wd, 'great total', 'all ringers', 0, 4000);
      const shut = [0, 0, 8][w]; let t = 300, i = 0; const add = (kind: string, box: string, name: string, dt = 0) => { if (i >= n - (kind === 'close' ? 0 : shut)) return; const x: Visit = { id: ++i, kind, who: '', box, name, hour: 0, add: 1 + Math.floor(r.rnd() * 9), at: Math.round(t + dt), due: 0, road: Math.floor(r.rnd() * 40), saw: 0, start: 0, end: 0, reads: [], boxes: [], writes: [], tries: 0, h: null, st: 0, told: '', from: 0 }; x.due = x.at + (kind === 'report' || kind === 'close' ? 16000 : 10000); wd.visits.push(x) };
      let rooms = 0; while (i < n - shut) {
        const u = r.rnd(), k = r.rnd();
        if (u < .5) add('tally', 'strokes', names[100 + Math.floor(k * k * B)]); else if (u < .66) { const d = `duty in ${pick(r, towns)}`; add('home', d, ''); if (w || r.rnd() < .5) add('home', d, '', w ? r.rnd() * 500 : 1800); add('on', d, '', 2500 + r.rnd() * 3000); if (r.rnd() < .8) add('on', d, '', 2500 + r.rnd() * 3000) }
        else if (u < .97 || !w) { const box = `room ${1 + rooms % 3}, day ${1 + Math.floor(rooms / 9)}`; rooms++; const m = w ? 1 + Math.floor(r.rnd() * 3) : 1; for (let j = 0; j < m; j++) add('room', box, '', w ? r.rnd() * 700 : 0) } else add('report', '', '');
        t += 1 + gap(r, g * 1.5);
      }
      const end = t; for (let k = 0; k < shut; k++) { t = 300 + end * (k + .2 + r.rnd() * .5) / shut; add('close', 'strokes', 'all ringers') } t = end;
      wd.visits.sort((a: Visit, b: Visit) => a.at - b.at); wd.visits.forEach((x: Visit, i: number) => { x.id = i + 1 }); if (!w) for (const [k, x] of (wd.visits as Visit[]).entries()) { x.at = 300 + k * 2400; x.due = x.at + 10000 } for (const x of wd.visits) post(wd, x.at, 'start', { x }); r.total = n; r.dawn = Math.max(t, n * 100) + 60000;
    },
    api: r => {
      const w = r.world, list = (a: Val[]) => new List(a);
      const start = (x: Visit) => {
        if (!x.who) { const box: Page[] = w.boxes.get(x.box) ?? []; if (x.kind === 'home' || x.kind === 'on') { const p = box.find(p => at(p, w.no) === (x.kind === 'home' ? 'on' : 'off') && !w.busy.has(p.name)) ?? box.find(p => !w.busy.has(p.name)) ?? box[0]; x.name = p.name; x.who = p.name; w.busy.add(p.name) } else x.who = w.names[w.spare++ % w.names.length]; if (x.kind === 'room') x.hour = 6 + Math.floor(r.rnd() * 3) * 2; if (!x.name) x.name = x.who; x.from = r.vm.now }
        x.tries++; x.saw = w.no; x.start = r.vm.now; x.st = 1; const z = wish(w, x, x.saw); x.reads = z.reads; x.writes = z.writes; x.boxes = x.kind === 'home' || x.kind === 'room' ? [x.box] : []; post(w, r.vm.now + (x.kind === 'report' || x.kind === 'close' ? 2500 : 500) + r.rnd() * 900, 'ready', { x }); r.emit('knock');
      };
      const bad = (k: number, x: Visit, box: string, why: string) => { w.broke++; w.by[k]++; w.spot ??= { box, t: r.vm.now, x, no: w.no + 1 }; r.blame(why); r.emit('crash') };
      const on: Record<string, (e: any) => void> = { start: e => start(e.x), ready: e => { w.cur = e.x } };
      const next = nextOf(r, on);
      return {
        _next: vm => { w.cur = null; return next(vm) }, _ready: () => w.cur !== null, count: () => w.no,
        _visit: () => { const x: Visit = w.cur; return new Host('visit', { id: x.id, back: x.tries - 1, who: x.who, does: DOES[x.kind], saw: x.saw, read: list(x.reads.map(p => p.h)), wrote: list(x.writes.map(([p]) => p ? p.h : new Tuple([x.box, x.who]))), searched: list(x.boxes.slice()) }) },
        _told: (vm, [v]) => {
          const x: Visit = w.cur; r.spend(1); if (v === null || v === undefined) raise('TypeError', 'on_finish() returned nothing. Return True or False'); w.last = x; x.end = vm.now; if (x.box && !w.spot) w.show = x.box;
          if (!r.vm.truth(v)) { x.st = 3; w.back++; if (vm.now > x.due + 20000) { x.st = 5; r.late++; w.busy.delete(x.name); if (x.kind === 'close') w.week[1]++; r.blame(`${x.who} (${DOES[x.kind]}) was sent back ${x.tries} times and gave up. ${ALWAYS}`); r.emit('send', { road: x.road, late: true }); return null } start(x); return null }
          let broken = false; if (x.writes.length) {
            // Would he write the same if he looked at the book as it is now? If not, no order of the visits, one after another, gives this result.
            const z = wish(w, x, w.no), same = z.writes.length === x.writes.length && z.writes.every(([, val], i) => val === x.writes[i][1]);
            if (!same) {
              broken = true; const box: Page[] = w.boxes.get(x.box)!; if (x.kind === 'tally') { const p = x.writes[0][0]!, now = at(p, w.no), old = at(p, x.saw); bad(0, x, x.box, `${x.who} had read ${old} strokes for ${p.name} and wrote ${x.writes[0][1]}. ${now < old ? `But the week was closed since then, so ${old} strokes are counted twice` : `But the page said ${now} by then, so ${now - old} strokes are lost`}`) }
              else if (x.kind === 'close') { const all: Page[] = w.report, n = all.reduce((n, p) => n + at(p, w.no) - at(p, x.saw), 0); bad(0, x, x.box, `${x.who} added up all strokes and set the pages to 0. But ${all.filter(p => at(p, w.no) !== at(p, x.saw)).length} of the pages had changed since his copy, so the great total is wrong by ${Math.abs(n)}`) }
              else if (x.kind === 'home') bad(1, x, x.box, `${x.who} went home and saw ${x.reads.filter(p => p.name !== x.name && at(p, x.saw) === 'on').map(p => p.name).join(' and ')} on duty. But they went home at the same moment. Nobody is on ${x.box} now`);
              else bad(2, x, x.box, `${x.box} at ${x.hour}: ${x.who} searched the drawer and found nobody at this hour. ${box.find(p => at(p, w.no) === x.hour)?.name} had put a page in since. Two groups stand at the door`);
            }
            w.no++; for (const [p, val] of x.writes) if (p) p.v.push({ no: w.no, val }); else page(w, x.box, x.who, w.no, val);
          }
          x.st = broken ? 4 : 2; w.busy.delete(x.name); if (x.kind === 'close') w.week[broken || vm.now > x.due ? 1 : 0]++; if (broken) { r.lost++; r.emit('lost', { road: x.road }) } else if (vm.now > x.due) { r.late++; r.blame(`${x.who} (${DOES[x.kind]}) was sent back ${x.tries - 1} times and was too late. ${ALWAYS}`); r.emit('send', { road: x.road, late: true }) } else { r.good++; r.emit('send', { road: x.road, late: false }) } return null;
        },
      };
    },
    judge: r => { const [a, b, c] = r.world.by, t = [a && `strokes lost ${a} times`, b && `nobody on duty ${b} times`, c && `a room given twice ${c} times`].filter(Boolean).join(', '), [ok, no] = r.world.week; return t || (no > ok ? `the week was closed in time only ${ok} of ${ok + no} times` : '') },
    view: r => {
      const w = r.world, s = w.spot, week: Visit | undefined = s ? undefined : w.visits.find((x: Visit) => x.kind === 'close' && x.st === 1) ?? w.visits.findLast((x: Visit) => x.kind === 'close' && x.end > r.vm.now - 4000), box: string = s ? s.box : week ? week.box : w.show, now = s ? Math.min(r.vm.now, s.t + 1200) : r.vm.now, W = 40, C = 150, t0 = now - W * C; if (!box) return [];
      const L: Visit[] = w.visits.filter((x: Visit) => x.box === box && x.start && x.start < now && (x.st === 1 || x.end > t0) && x !== week).slice(week ? -7 : -8), v: number[] = []; if (week) L.unshift(week); for (const x of L) for (let i = 0; i < W; i++) { const a = t0 + i * C, e = a + C, end = x.st === 1 ? now : x.end; v.push(e <= x.from || a > end ? 0 : a <= end && e > end && x.st !== 1 ? (x.st === 4 ? 3 : 4) : a >= x.start || e > x.start ? 2 : 1) }
      const no = s ? s.no : w.no, P: Page[] = (w.boxes.get(box) ?? []).filter((p: Page) => at(p, no) !== undefined).slice(0, 8), val = P.map(p => at(p, no)), hours = val.filter((x, i) => val.indexOf(x) !== i);
      return [{ kind: 'grid', label: `${week ? `Top: ${week.who} closes the week` : `"${box}" by visit`}. Yellow: at work. Blue: let in. Grey: sent back${s ? '. Red: broke a rule' : ''}`, w: W, v: v.length ? v : Array(W).fill(0) },
        { kind: 'cells', label: s ? `The drawer after ${s.x.who} was let in. Cross: against the rule` : `The drawer "${box}" now`, v: P.map((p, i) => `${p.name} ${val[i]}`), bad: s?.x.kind === 'home' && !val.includes('on') ? P.map((_, i) => i) : box.startsWith('room') ? val.flatMap((x, i) => hours.includes(x) ? [i] : []) : s?.x.kind === 'tally' ? P.flatMap((p, i) => p.name === s.x.name ? [i] : []) : [], dim: val.flatMap((x, i) => x === 'off' ? [i] : []) },
        { kind: 'bars', label: `Broken rules, and visitors sent back (${w.back})`, v: [...w.by, w.week[1], w.back], names: ['strokes lost', 'nobody on duty', 'room given twice', 'week not closed', 'sent back'], bad: [0, 1, 2, 3], max: Math.max(20, w.back, ...w.by) }];
    },
    hints: ['Read the message about the two ringers who went home. Each of them saw the other one on duty, and each copy was right when it was taken. They changed two different pages, so nobody wrote over anything.', 'It is not enough to ask whether two people changed the same page. The decision of a visitor stands on what he has read. When is that decision still good at the end?', 'It is good if nothing that he has read was changed after his copy. So write down for every page the number of the last visit that changed it, and compare it with visit.saw. A visitor who found nothing in a drawer has read something too: that nothing was there. So look at the drawers that were searched as well. To send back everybody after any change is safe, but the crowd never gets through. And think about somebody who changes nothing at all.', 'The man who closes the week reads every page of strokes, and that takes long. While he adds up, somebody always changes one of them, so an honest check sends him back again and again. Remember who was sent back and which pages he needs. Until he is done, send back the others who want to change these pages. They are quick and lose little. And forget him when he is done, also if he changed nothing in the end.', `page_changed = {}
drawer_changed = {}
first = {}                       # who may go first now: his id -> the pages that he needs

def on_finish(visit):
    if visit.wrote:              # and who changes nothing? His copy was true for one moment
        # somebody else goes first, and this visit changes one of his pages: False
        ...
        for page in visit.read:
            if page_changed.get(page, 0) > visit.saw:
                ...              # not the first time? Then he goes first from now on
                return False
        for drawer in visit.searched:
            ...
        # he comes in: write down his number for every page and every drawer that he changes
        ...
    first.pop(visit.id, None)
    return True`],
    card: { name: 'Serialisable isolation: write skew, phantoms, and starving transactions', plain: 'With snapshot isolation everybody works on a frozen copy, and only two writes to the same row collide. Two people can then break a rule together without touching the same row: write skew. The cure is to check at the end that nothing which was read, or searched and not found, has changed. A long visit can lose this check for ever, so somebody has to let it go first.', work: 'PostgreSQL calls snapshot isolation REPEATABLE READ and allows write skew there. Its SERIALIZABLE level finds the danger and stops one side with error 40001, and your program must run the whole transaction again. FoundationDB works almost like your code: it checks the ranges that were read against the latest changes, and lets pure readers pass. Your check is a little too careful. It sometimes sends back a visitor who would have done no harm, and real databases do that too. To check only at the end is called optimistic: cheap when people rarely meet, bad for long work on busy rows. Many systems let the older transaction go first, as Google Spanner does. To count refusals instead is a trap, because short visits collect them faster than long ones.', practise: 'Open two psql windows, BEGIN ISOLATION LEVEL REPEATABLE READ in both, and play the two ringers with a small table. Then do it again with SERIALIZABLE and read the error.', say: 'What is the difference between a lost update and write skew, and which isolation level stops which? And why can a long report that also writes starve under optimistic control?', twist: 'You may only use READ COMMITTED. How do you protect the rule about the duty with SELECT ... FOR UPDATE, and why does this not work for the free room?' },
    found: ['Everybody kept the rules, and this time the rules held too. In every town one lamp stays on all night, and under it sits somebody with a blanket and a sandwich.', 'Brother Ives hangs the book back on its nail. "Seven people can each be right," he says, "and wrong together. That is why somebody has to count."'],
  },
];
