import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { shuffle, int, question, answer, Host } from '../kit.ts';

const upto = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));

// ---- who still holds it ----
type Card = { id: number; h: Host; out: Card[]; hand: boolean; s: 0 | 1 | 2; seen: number };
/** One step of the program: m makes a card, t ties a to b, c cuts that thread, h takes a in the hand, d lets it go. */
type Move = [k: 'm' | 't' | 'c' | 'h' | 'd', a: Card, b?: Card];
type Guest = { at: number; due: number; moves: Move[]; rest: boolean; s: number };
/** Walks from the hands along the threads. Kept until the program moves again. */
const reach = (w: any): number => {
  if (w.known === w.version) return w.alive; w.known = w.version; w.epoch++; const st: Card[] = w.held.filter((c: Card) => c.s === 1); for (const c of st) c.seen = w.epoch; let n = 0;
  while (st.length) { const c = st.pop()!; n++; for (const d of c.out) if (d.s === 1 && d.seen !== w.epoch) { d.seen = w.epoch; st.push(d) } } return w.alive = n;
};
/** The cards around one card, for the picture. */
const around = (up: Iterable<Card>, c: Card, ok: (x: Card) => boolean) => { const set = [c]; for (let i = 0; i < set.length && set.length < 9; i++) { for (const d of set[i].out) if (ok(d) && !set.includes(d) && set.length < 9) set.push(d); if (i < 3) for (const u of up) if (set.length < 9 && ok(u) && !set.includes(u) && u.out.includes(set[i])) set.push(u) } return set };

// ---- hot path ----
type Step = (string | number)[];
type Sheet = { name: string; steps: Step[]; h: Tuple; fields: string[]; long: boolean };
type Job = { h: Host; sheet: Sheet; box: number[]; order: string[]; shape: number; at: number; due: number; s: number };
const FIELDS = ['weight', 'miles', 'price', 'boxes', 'stamps', 'tax', 'guests', 'oil', 'nights', 'rope'], ARITH: Record<string, number> = { add: 4, sub: 4, mul: 4 }, SIZE: Record<string, number> = { set: 3, ...ARITH, get: 3, peek: 3, ring: 2, say: 2, sayif: 3 };
const calc = (o: string, a: number, b: number) => { const x = o === 'add' ? a + b : o === 'sub' ? a - b : a * b; return Number.isSafeInteger(x) ? x : 0 };
/** Which steps of a sheet are really needed: known results first, then backwards from what is said. */
const needed = (steps: Step[]): boolean[] => {
  const known = new Map<any, number>(), v = (x: any) => typeof x === 'number' ? x : known.get(x), kind = steps.map(s => {
    const [o, x, a, b] = s as any[]; if (o === 'say') return 2; if (o === 'sayif') return v(x) === 0 ? 0 : 2; if (o === 'ring') { known.delete(x); return 2 }
    const p = o === 'set' ? v(a) : ARITH[o] && v(a) !== undefined && v(b) !== undefined ? calc(o, v(a)!, v(b)!) : undefined; if (p !== undefined) { known.set(x, p); return 0 } known.delete(x); return 1 }), live = new Set<any>();
  // A step that reads a known number does not need the step that made it.
  known.clear(); const reads = steps.map(s => { const [o, x, a, b] = s as any[], names = (o === 'say' ? [x] : o === 'sayif' ? [x, a] : o === 'set' || ARITH[o] ? [a, b] : []).filter(n => typeof n === 'string' && !known.has(n)); if (o !== 'say' && o !== 'sayif') { const p = o === 'set' ? v(a) : ARITH[o] && v(a) !== undefined && v(b) !== undefined ? 1 : undefined; if (p !== undefined) known.set(x, p); else known.delete(x) } return names });
  const out = steps.map(() => false); for (let i = steps.length - 1; i >= 0; i--) { const [o, x] = steps[i], makes = o !== 'say' && o !== 'sayif', on = kind[i] === 2 || (kind[i] === 1 && live.has(x)); if (makes && (on || kind[i] === 0)) live.delete(x); if (on) { out[i] = true; for (const n of reads[i]) live.add(n) } } return out;
};
/** One kind of job. A long sheet is full of settings, notes for a checker who left years ago, and sums nobody uses. */
const write = (r: Run, name: string, long: boolean, w: number, bell = false): Sheet => {
  const f = shuffle(FIELDS.slice(), r.rnd).slice(0, long ? 3 : 2), s: Step[] = [], n = (a = 2, b = 9) => upto(r, a, b), notes = ['n1', 'n2', 'n3', 'n4'], op = () => ['add', 'sub', 'mul'][n(0, 2)];
  s.push(['set', 'check', long || r.rnd() < .5 ? 0 : 1], ['set', 'hour', 60]); if (long) s.push(['mul', 'day', 'hour', 24], ['set', 'two', 2], ['sub', 'extra', 'two', 2], ['mul', 'week', 'day', 7]);
  s.push(['get', 'a', f[0]], ['set', 'rate', n()], ['mul', 'x', 'a', 'rate']);
  const junk = (k: number) => { for (let i = 0; i < k; i++) { const u = r.rnd(), t = notes[n(0, 3)]; if (u < .3) s.push([op(), t, 'a', 'hour']); else if (u < .5) s.push(['add', t, 'x', n()]); else if (u < .75) s.push(['mul', t, 'day', n()], ['sub', t, t, 'week']); else s.push(['sayif', r.rnd() < .5 ? 'check' : 'extra', t]) } };
  if (long) { s.push(['add', 'n1', 'x', 'day'], ['set', 'n2', 'week'], ['set', 'n3', 1], ['set', 'n4', 'a']); junk(n(11, 13)) } else s.push(['add', 'n1', 'x', 1], ['sayif', 'check', 'n1']);
  s.push(['get', 'b', f[1]]); if (w) s.push(['set', 'rate', n(3, 12)]); s.push(['mul', 'y', 'b', 'rate'], ['add', 'x', 'x', 'y']);
  if (long) { junk(n(11, 13)); s.push(['get', 'c', f[2]]); if (w) s.push(['set', 'hour', 'c'], ['add', 'x', 'x', 'hour']); else s.push(['add', 'x', 'x', 'c']); junk(3) }
  if (r.rnd() < .5 || bell) s.push(['ring', 'bell']); s.push([op(), 'x', 'x', long ? 'day' : 'rate'], ['say', 'x']); if (long) s.push(['sayif', 'extra', 'week'], ['sayif', 'b', 'y']);
  return { name, steps: s, h: new Tuple(s.map(t => new Tuple(t as Val[]))), fields: f, long };
};
const JOBS = 'tide bill,ferry list,rope order,lamp oil,harbour tax,crane shift,fish price,guest book,net repair,salt count,mail bag,coal bill,dock rent,bell rota,barrel mark,chart loan'.split(','), HAND = 20, GET = 60, PLATE = 2, CUT = 2500, CUT1 = 60;

// ---- any pattern ----
type Piece = { c: string; m: string };
const pieces = (rule: string): Piece[] => { const p: Piece[] = []; for (const c of rule) if ('*+?'.includes(c)) p[p.length - 1].m = c; else p.push({ c, m: '' }); return p };
/** Does the rule fit anywhere in the text? All places in the rule are followed at once, so the text is read once. */
const fits = (rule: string, text: string): boolean => {
  const p = pieces(rule), end = p.length; let on = new Set<number>(); const enter = (s: Set<number>, i: number) => { for (; !s.has(i); i++) { s.add(i); if (i === end || (p[i].m !== '*' && p[i].m !== '?')) return } };
  enter(on, 0); for (const c of text) { if (on.has(end)) return true; const nx = new Set<number>(); enter(nx, 0); for (const i of on) if (i < end && (p[i].c === '.' || p[i].c === c)) { if (p[i].m === '*' || p[i].m === '+') { nx.add(i); enter(nx, i + 1); if (p[i].m === '*') enter(nx, i) } else enter(nx, i + 1) } on = nx } return on.has(end);
};
const WORDS = 'the,ferry,is,late,again,and,nobody,knows,why,please,send,three,barrels,of,lamp,oil,to,harbour,before,noon,my,aunt,says,rope,too,short,bring,bread,tide,was,high,we,wait,at,seven,bells,with,wet,feet,good,morning,from,pier,nine'.split(',');
const RULES: string[][] = [
  ['fer+y', 'l.te', 'oi?l', 'lamps?', 'no*n', 'to+ short', 'h.r?bour', 'be+ls'],
  ['fer.*late', 'lamp.*oil', 'n?o+n', 'at.seven', 'be*l+s?', 'th.e+', 'wh?y.*aunt', 'pier.*nine', 'ba?r+e?ls', 'hi?gh', 'w?a?i?t', 'ten.*bells', 's?e?n?d?h'],
  ['harbour.*before.*noon', 'fer+y.*again', 'k?n?o?w?s?q', 'three.*of.*oil', 'p?i?l?o?t?x', 'br?e?a?d', 'ten.*bells', 'a?n?c?h?o?r?z', 'o+.?o+k', 'l?a?m?p?s', 'q.*z', 'my.*aunt.*says', 'w+e+t* feet', 'pier.?nine', 'mo+rning.*ti?de'],
];
/** Rules that look harmless. Each has a letter that makes a program try the same thing again and again. */
const HEAVY = [(k: number) => ['o?'.repeat(k) + 'o'.repeat(k) + 'k', 'o'], () => ['.*.*=.*', ''], (k: number) => ['l*'.repeat(3 + k % 3) + 'x', 'l'], (k: number) => ['h?a?'.repeat(k >> 1) + 'haz', 'ha'], () => ['a*.a*.a*b', 'a']] as ((k: number) => string[])[];

// ---- the translators ----
type Op = [string, ...(string | number)[]];
type Prog = { h: Host; text: string; lines: string[]; at: number; due: number; limit: number; asks: number[]; wrong: number; out: (string | number)[]; from: number[]; s: number };
const TWO: Record<string, [string, (a: any, b: any) => number]> = { '+': ['add', (a, b) => a + b], '-': ['sub', (a, b) => a - b], '*': ['mul', (a, b) => a * b], '<': ['less', (a, b) => +(a < b)], '<=': ['atmost', (a, b) => +(a <= b)], '==': ['same', (a, b) => +(a === b)] };
const DO: Record<string, (a: any, b: any) => number> = Object.fromEntries(Object.values(TWO)), OPN: Record<string, number> = { push: 2, load: 2, store: 2, jump: 2, unless: 2, say: 1, ask: 1, ...Object.fromEntries(Object.keys(DO).map(k => [k, 1])) };
/** The translator of the house: gives the steps, or the number of the first line with a mistake. */
const translate = (lines: string[], fold: boolean, where: number[] = []): Op[] | number => {
  const out: Op[] = [], names = new Map<string, string>(), open: { at: number; hole: number; loop: boolean }[] = []; let L = 0;
  try {
    for (; L < lines.length; L++) {
      const t = lines[L].match(/"[^"]*"|[a-z]+|\d+|<=|==|[-+*<()=]|\S/g) ?? []; let i = 0; if (!t.length) continue; const oops = (): never => { throw 0 };
      type E = { k: string; v?: string | number; c: Op[] }; const isName = (x?: string) => !!x && /^[a-z]+$/.test(x) && !['let', 'say', 'while', 'if', 'else', 'end', 'ask'].includes(x);
      const two = (o: string, a: E, b: E): E => { if (a.k !== b.k || (o !== '==' && a.k !== 'n')) oops(); const [n, f] = TWO[o]; if (fold && a.v !== undefined && b.v !== undefined) { const v = f(a.v, b.v); return { k: 'n', v, c: [['push', v]] } } return { k: 'n', c: [...a.c, ...b.c, [n]] } };
      const atom = (): E => { const x = t[i++]; if (x === '(') { const e = cmp(); if (t[i++] !== ')') oops(); return e } if (/^\d/.test(x ?? '')) return { k: 'n', v: +x!, c: [['push', +x!]] }; if (x?.[0] === '"' && x.length > 1) return { k: 't', v: x.slice(1, -1), c: [['push', x.slice(1, -1)]] }; if (x === 'ask') return { k: 'n', c: [['ask']] }; if (!isName(x) || !names.has(x!)) oops(); return { k: names.get(x!)!, c: [['load', x!]] } };
      const row = (next: () => E, ops: string[]) => () => { let a = next(); while (ops.includes(t[i])) { const o = t[i++]; a = two(o, a, next()) } return a }, sum = row(row(atom, ['*']), ['+', '-']), cmp: () => E = row(sum, ['<', '<=', '==']);
      const whole = () => { const e = cmp(); if (i < t.length) oops(); return e }, w = t[i++];
      if (w === 'let') { const n = t[i++]; if (!isName(n) || t[i++] !== '=') oops(); const e = whole(); if ((names.get(n!) ?? e.k) !== e.k) oops(); names.set(n!, e.k); out.push(...e.c, ['store', n!]) }
      else if (w === 'say') out.push(...whole().c, ['say']); else if (w === 'while' || w === 'if') { const at = out.length, e = whole(); if (e.k !== 'n') oops(); out.push(...e.c, ['unless', 0]); open.push({ at, hole: out.length - 1, loop: w === 'while' }) }
      else if (w === 'else') { const o = open.at(-1)!; out.push(['jump', 0]); out[o.hole][1] = out.length; o.hole = out.length - 1 } else if (w === 'end') { const o = open.pop()!; if (o.loop) out.push(['jump', o.at]); out[o.hole][1] = out.length } else oops(); while (where.length < out.length) where.push(L);
    }
  } catch (e) { if (e !== 0) throw e; return L + 1 } return out;
};
/** Runs steps on the stack machine, at most `limit` of them. asks: what the customer answers, one number after the other. */
const drive = (s: Op[], limit: number, asks: number[]) => {
  const st: any[] = [], v = new Map<any, any>(), out: any[] = [], by: number[] = [], heat = s.map(() => 0); let pc = 0, beats = 0, asked = 0, why = '';
  while (pc < s.length && !why) { if (beats >= limit) { why = `was not finished after ${limit} beats`; break } beats++; heat[pc]++; const [o, a] = s[pc++];
    if (o === 'push') st.push(a); else if (o === 'load') { if (!v.has(a)) why = `loaded '${a}' before anything was stored there`; st.push(v.get(a)) } else if (o === 'jump') pc = a as number; else if (o === 'ask') st.push(asks[asked++ % asks.length]); else { if (st.length < (DO[o] ? 2 : 1)) { why = `needed a number for '${o}', but the pile was empty`; break } const x = st.pop(); if (o === 'store') v.set(a, x); else if (o === 'say') { out.push(x); by.push(pc - 1) } else if (o === 'unless') { if (!x) pc = a as number } else { const y = st.pop(); if (o !== 'same' && (typeof x !== 'number' || typeof y !== 'number')) { why = `had a text in '${o}'`; break } const z = DO[o](y, x); if (!Number.isSafeInteger(z)) { why = 'got a number that is too big'; break } st.push(z) } } if (st.length > 200) why = 'put too much on the pile' }
  return { out, by, beats, why, heat, at: why && !why.startsWith('was not') ? pc - 1 : -1 };
};
const NAMED = 'coins,boats,days,lamps,miles,rope,bread,guests,tide,crates'.split(','), TEXTS = ['rich', 'too late', 'come in', 'high water', 'no more rope', 'if in doubt, wait'];
const compose = (r: Run, w: number): string[] => {
  const nums: string[] = [], out: string[] = [], n = (a = 2, b = 9) => upto(r, a, b), v = () => nums[upto(r, 0, nums.length - 1)], pad = (d: number) => '  '.repeat(d), sp = w && r.rnd() < .3 ? '' : ' ', J = (...x: (string | number)[]) => x.join(sp);
  const still = () => [() => `(${J(60, '*', 24)})`, () => `(${J(n(), '+', n(), '*', n())})`, () => `(${J(n(20, 40), '-', n(), '-', n())})`, () => `(${J(n(), '*', n(), '*', n())})`][n(0, 3)]();
  const expr = (): string => !w ? [() => J(v(), '+', n()), () => J(v(), '+', v(), '-', n()), () => J(n(), '*', n()), () => J(v(), '*', n(), '+', n())][n(0, 3)]() : [() => J(v(), '+', n(), '*', n()), () => J(v(), '-', n(), '-', n()), () => J(`(${J(v(), '+', n())})`, '*', n()), () => J(v(), '+', still()), () => J(n(), '*', n(), '*', v()), () => J(v(), '-', v(), '+', still()), () => J('ask', '*', n(), '-', v())][n(0, 6)]();
  const pool = shuffle(NAMED.slice(), r.rnd), make = (d: number, e = expr()) => { const x = nums.length < 5 && !d ? pool[nums.length] : v(); out.push(`${pad(d)}let ${x} = ${e}`); if (!nums.includes(x)) nums.push(x) };
  make(0, String(n())); make(0, 'ask'); if (!w) { for (let i = n(2, 4); i--;) r.rnd() < .5 ? make(0) : out.push('say ' + expr()); out.push('say ' + v()); return out }
  const cond = () => [() => J(v(), '<', still()), () => J(v(), '<=', n(20, 200)), () => J(J(v(), '-', v()), '<', n()), () => J(v(), '==', J(n(), '*', n()))][n(0, 3)]();
  const iff = (d: number) => { out.push(`${pad(d)}if ${cond()}`, `${pad(d + 1)}say ${r.rnd() < .5 ? `"${TEXTS[n(0, 5)]}"` : expr()}`); if (r.rnd() < .6) { out.push(`${pad(d)}else`); r.rnd() < .5 ? make(d + 1) : out.push(`${pad(d + 1)}say ${expr()}`) } out.push(`${pad(d)}end`) };
  const loop = (k: string, times: number, d: number, inner?: () => void) => { out.push(`${pad(d)}let ${k} = 0`, `${pad(d)}while ${r.rnd() < .5 ? J(k, '<', times) : J(k, '<', `(${J(times - 4, '+', 4)})`)}`); for (let i = n(1, 2); i--;) { const x = v(); out.push(`${pad(d + 1)}let ${x} = ${[J(x, '+', k, '*', still()), J(x, '+', n(), '*', 60, '*', k), J(x, '-', k, '+', still()), J(x, '-', 'ask', '+', still())][n(0, 3)]}`) } inner?.(); out.push(`${pad(d + 1)}let ${k} = ${J(k, '+', 1)}`, `${pad(d)}end`) };
  if (r.rnd() < .5) out.push(`let word = "${TEXTS[n(0, 5)]}"`, 'say word'); make(0); if (r.rnd() < .6) iff(0); const many = [0, 6, 14][w];
  loop('i', many + n(), 0, r.rnd() < .5 ? () => r.rnd() < .5 ? loop('j', 4 + n(1, 5), 1) : iff(1) : undefined); out.push('say ' + v()); if (w > 1 && r.rnd() < .6) { loop('k', many + n(), 0); out.push('say ' + expr()) } if (r.rnd() < .5) iff(0); out.push('say ' + J(v(), '+', v())); return out;
};
/** Puts one mistake into a program. */
const spoil = (r: Run, lines: string[], w: number) => { const at = lines.map((l, i) => /^ *(say|let) /.test(l) && !/"/.test(l) ? i : -1).filter(i => i > 1), i = at[upto(r, 0, at.length - 1)], l = lines[i], e = l.replace(/^ *(say |let [a-z]+ = )/, ''), head = l.slice(0, l.length - e.length); lines[i] = [() => head + e + ' + ' + ['coin', 'moon', 'bots', 'lampss'][upto(r, 0, 3)], () => head + '(' + e, () => head + e + ' +', () => head + e + ' 7', () => head + e + ' + "tea"', () => head + '"tea" * ' + upto(r, 2, 9), () => `let ${lines[0].split(' ')[1]} = "tea"`, () => head + e + ' - "ten"'][upto(r, 0, w === 1 ? 3 : 7)]() };
/** After each customer: how full the wall is, how much of it is really in use, and one example of what was left hanging. */
function note(r: Run) {
  const w = r.world, real = reach(w); w.hist.push(w.up.size); w.live.push(real); w.took.push(w.guests[w.at - 1].rest ? 0 : r.vm.now - w.start);
  if (w.picBad) return; let c: Card | null = null; if (w.up.size > real) for (const x of w.up) if (x.seen !== w.epoch) { c = x; break }
  if (!c) { w.pic = []; w.links = []; w.pics = ''; return } if (w.pic[0] !== c) { w.pic = around([...w.up].filter((x: any) => x.seen !== w.epoch) as Card[], c, x => x.s === 1 && x.seen !== w.epoch); w.links = w.pic.map((x: Card) => x.out.slice()) } w.pics = `${w.up.size - real} cards hang for nothing. In red the oldest of them, and who holds it`;
}

export const langB: Night[] = [
  {
    id: 'who-still-holds-it', place: 'yard', storm: .3, words: ['Served', 'Late or failed', 'Still to come'],
    title: 'Who still holds it?', job: 'Take down the cards that nobody can reach any more', need: [1, .97, .97], sizes: ['24 customers, 200 pegs', '160 customers, 600 pegs', '600 customers, 3,600 pegs'], par: 285433,
    brief: ["In the back room of the translators a program is running. It was never switched off. Everything it makes, it writes on a card and hangs on a peg, and it ties threads from card to card. A few cards it holds in its hands, and from there it finds the others along the threads. It never takes a card down. \"Nobody told it to,\" says Yara.", "That is your work. A card that cannot be reached from the hands, along any threads, can never be used again. Take it down. When the wall is full, the program cannot make a new card, and the customer goes home. And when you take down a card that it can still reach, it will go there one day and find an empty peg. That must not happen even once.", "While your code works, the program stands still. A customer waits at most 8,000 ticks. Most cards are needed for one customer only. A table of older cards stays for a long time. Now and then the shutters go down, and then nobody waits."], calls: [
      ['made(card)', 'you write this', 'Called when the program has hung up a new card. It holds the card in its hands'],
      ['tied(card, other)', 'you write this', 'Called after a thread was tied from card to other. card is None when the program took other in its hands'],
      ['untied(card, other)', 'you write this', 'Called after that thread was cut. card is None when the program let go of other'],
      ['tidy(closed)', 'you write this', 'Called after each customer, and once before the first. closed is True when the shutters stay down for a long time now, long enough for any work'],
      ['hands()', '1 tick', 'A list of the cards that the program holds in its hands now'],
      ['threads(card)', '1 tick', 'A list of the cards that this card has threads to'],
      ['wall()', '1 tick', 'A list of all cards that hang on the wall, oldest first'],
      ['take_down(card)', '1 tick', 'Take a card off its peg. Its own threads fall off with it, without a call of untied()'],
      ['free_pegs()', 'free', 'How many pegs are empty'],
      ['PEGS', 'free', 'How many pegs the wall has'],
    ],
    driver: 'while _open():\n    for _i in range(_next()):\n        _k = _move()\n        if _k == 1:\n            made(_a())\n        elif _k == 2:\n            tied(_a(), _b())\n        elif _k == 3:\n            untied(_a(), _b())\n    tidy(_served())\n',
    start: `# Counts how many threads and hands hold each card. At zero, it goes.
holders = {}

def made(card):
    holders[card] = 1

def tied(card, other):
    holders[other] += 1

def untied(card, other):
    holders[other] -= 1
    if holders[other] == 0:
        for next_card in threads(other):
            untied(other, next_card)
        del holders[other]
        take_down(other)

def tidy(closed):
    pass
`,
    setup(r, w) {
      const n = [24, 160, 600][w], PEGS = [200, 600, 3600][w], every = [700, 900, 1400][w], shelves = [3, 6, 50][w], deep = [4, 10, 30][w], rings = [0, .7, .85][w], stay = 8000, rest = [9, 45, 150][w], shut = [9000, 40000, 100000][w];
      let id = 0; const card = (): Card => { const c: Card = { id: ++id, h: null as any, out: [], hand: false, s: 0, seen: 0 }; c.h = new Host('card', { id: c.id }); real.set(c.h, c); return c }, real = new Map<Val, Card>();
      const root = card(), shelf: { c: Card; has: Card[] }[] = [], open: { c: Card; till: number }[] = [];
      const ring = () => r.rnd() < rings;
      /** An entry for the table: one card, or two that may hold each other. */
      const entry = (m: Move[]) => { const e = card(); m.push(['m', e]); if (r.rnd() < .5) { const p = card(); m.push(['m', p], ['t', e, p], ['d', p]); if (ring()) m.push(['t', p, e]) } return e };
      const put = (m: Move[], s: typeof shelf[0], e: Card) => { m.push(['t', s.c, e], ['d', e]); s.has.push(e) };
      const first: Move[] = [['m', root]]; for (let i = 0; i < shelves; i++) { const s = { c: card(), has: [] as Card[] }; shelf.push(s); first.push(['m', s.c], ['t', root, s.c], ['d', s.c]); for (let j = 0; j < deep; j++) put(first, s, entry(first)) }
      const guests: Guest[] = [{ at: 0, due: Infinity, moves: first, rest: true, s: 0 }]; let t = [2500, 12000, 150000][w], since = 0;
      for (let i = 0; i < n; i++) {
        const m: Move[] = [], job = card(), kids: Card[] = []; m.push(['m', job]); const k = w < 2 ? upto(r, 5, 9) : upto(r, 9, 17), round = ring();
        for (let j = 0; j < k; j++) { const c = card(), from = j && r.rnd() < .5 ? kids[upto(r, 0, kids.length - 1)] : job; m.push(['m', c], ['t', from, c], ['d', c]); if (round && r.rnd() < .6) m.push(['t', c, from]); kids.push(c) }
        for (let j = 0; j < 2; j++) { const s = shelf[upto(r, 0, shelves - 1)], e = s.has[upto(r, 0, s.has.length - 1)]; m.push(['h', e], ['t', kids[upto(r, 0, k - 1)], e], ['d', e]); if (!j && r.rnd() < .4) { const extra = card(); m.push(['m', extra], ['t', e, extra], ['d', extra]) } }
        for (let j = 0; j < 2; j++) { const s = shelf[upto(r, 0, shelves - 1)]; put(m, s, entry(m)); const [old] = s.has.splice(upto(r, 0, s.has.length - 2), 1); m.push(['c', s.c, old]) }
        if (r.rnd() < .15) open.push({ c: job, till: i + upto(r, 2, 12) }); else m.push(['d', job]);
        for (const o of open.filter(o => o.till === i)) m.push(['d', o.c]);
        since++; const stop = since >= rest * .8 && r.rnd() < 5 / rest; if (stop) since = 0;
        guests.push({ at: t, due: t + stay, moves: m, rest: stop, s: 0 }); t += Math.round(every * (.6 + r.rnd() * .8)) + (stop ? shut : 0);
      }
      r.world = { wave: w, PEGS, real, guests, at: 0, i: 0, up: new Set<Card>(), held: [] as Card[], a: null, b: null, version: 0, known: -1, epoch: 0, hist: [] as number[], live: [] as number[], took: [] as number[], start: 0, failed: '', early: 0, full: 0, pic: [] as Card[], picBad: null as Card | null, pics: '' };
      r.total = n; r.dawn = t + 60000;
    },
    consts: r => ({ PEGS: r.world.PEGS }),
    api: r => {
      const w = () => r.world, card = (h: Val, f: string): Card => { const c = w().real.get(h); if (!c) raise('TypeError', `${f}() needs a card, not ${typeName(h ?? null)}`); if (c.s !== 1) raise('ValueError', `card ${c.id} does not hang on the wall any more, so ${f}() cannot use it`); return c };
      const list = (a: Card[]) => new List(a.map(c => c.h)), fail = (why: string) => { if (!w().failed) { w().failed = why; r.blame(why) } };
      return {
        _open: () => r.left > 0,
        _next: vm => {
          const g: Guest = w().guests[w().at]; if (w().at > 1) note(r); w().i = 0; w().failed = '';
          if (g.at > vm.now) { r.waited += g.at - vm.now; vm.sleep(g.at - vm.now) } return g.moves.length;
        },
        _move: vm => {
          const W = w(), [k, a, b]: Move = W.guests[W.at].moves[W.i++]; W.version++; W.a = W.b = null; r.waited += 4; vm.sleep(4);
          if (k === 'm') { if (W.up.size >= W.PEGS) { W.full++; fail('there was no free peg left for a new card'); return 0 } a.s = 1; a.hand = true; W.up.add(a); W.held.push(a); W.a = a.h; return 1 }
          const gone = [a, b].find(c => c && c.s !== 1);
          if (k === 'd') { if (!a.hand) return 0; a.hand = false; W.held = W.held.filter((c: Card) => c !== a); if (a.s !== 1) return 0; W.b = a.h; return 3 }
          if (gone) { if (gone.s === 2 && k !== 'c') fail(`the program went to card ${gone.id}, and the peg was empty`); return 0 }
          if (k === 'h') { if (a.hand) return 0; a.hand = true; W.held.push(a); W.b = a.h; return 2 }
          W.a = a.h; W.b = b!.h; if (k === 't') { if (a.out.includes(b!)) return 0; a.out.push(b!); return 2 } const j = a.out.indexOf(b!); if (j < 0) return 0; a.out.splice(j, 1); return 3;
        },
        _a: () => w().a, _b: () => w().b,
        _served: vm => {
          const W = w(), g: Guest = W.guests[W.at++]; W.start = vm.now; if (W.at === 1) return true; const road = W.at % 40;
          if (W.failed) { g.s = 3; r.lost++; r.emit('lost', { road }) } else if (vm.now > g.due) { g.s = 2; r.late++; r.blame(`customer ${W.at - 1} waited ${vm.now - g.at} ticks, because the program stood still while you tidied`); r.emit('send', { road, late: true }) } else { g.s = 1; r.good++; r.emit('send', { road, late: false }) }
          if (r.left <= 0) note(r); return g.rest;
        },
        hands: () => { r.spend(1); return list(w().held.filter((c: Card) => c.s === 1)) },
        threads: (_v, [h]) => { const c = card(h, 'threads'); r.spend(1); return list(c.out.filter(d => d.s === 1)) },
        wall: () => { r.spend(1); return list([...w().up]) },
        free_pegs: () => w().PEGS - w().up.size,
        take_down: (_v, [h]) => {
          const W = w(), c = card(h, 'take_down'); r.spend(1); reach(W);
          if (c.seen === W.epoch) { W.early++; const by = [...W.up].find((x: any) => x.seen === W.epoch && x !== c && x.out.includes(c)) as Card | undefined; if (!W.picBad) { W.picBad = c; W.pic = [c, ...(by ? [by] : []), ...c.out.filter(d => d.s === 1 && d !== by).slice(0, 5)]; W.links = W.pic.map((x: Card) => x.out.slice()); W.pics = c.hand ? `Card ${c.id} was taken down, but the program had it in its hands` : `Card ${c.id} was taken down, but card ${by?.id} still had a thread to it` } r.blame(c.hand ? `card ${c.id} was taken down while the program held it` : `card ${c.id} was taken down, but card ${by?.id} still had a thread to it`); r.emit('dark', { road: c.id % 40 }); W.version++ }
          c.s = 2; W.up.delete(c); if (c.hand) { c.hand = false; W.held = W.held.filter((x: Card) => x !== c) } return null;
        },
      };
    },
    judge: r => r.world.early ? `${r.world.early} card${r.world.early === 1 ? ' was' : 's were'} taken down while the program could still reach ${r.world.early === 1 ? 'it' : 'them'}` : '',
    view: r => {
      const w = r.world, k = w.pic.length, held = new Set(w.held), hist = w.hist.slice(-70), live = w.live.slice(-70), took = w.took.slice(-40);
      const pic: Panel = { kind: 'graph', label: w.pics || 'No card is on the wall for nothing', nodes: w.pic.map((c: Card, i: number) => ({ x: k < 2 ? .5 : .5 + .38 * Math.cos(6.283 * i / k), y: k < 2 ? .5 : .5 + .4 * Math.sin(6.283 * i / k), name: String(c.id), s: c === w.picBad ? 3 : w.picBad ? 1 : 3 })), edges: w.pic.flatMap((c: Card, i: number) => (w.links[i] as Card[]).flatMap(d => { const j = w.pic.indexOf(d); return j < 0 ? [] : [{ a: i, b: j, s: 1 as const }] })) };
      return [{ kind: 'line', label: `Pegs in use, ${w.up.size} of ${w.PEGS}. Second line: cards the program can still reach`, v: hist.length ? hist : [0], v2: live.length ? live : [0], limit: w.PEGS }, pic,
      { kind: 'bars', label: 'Ticks you worked after each of the last customers. People leave when it nears the line', v: took.map((x: number) => Math.min(x, 9000)), limit: 8000, max: 9000, bad: took.flatMap((x: number, i: number) => x > 7000 ? [i] : []) }];
    },
    hints: ["Look at the line. The pegs in use climb, but the cards that the program can reach do not. Then look at the picture of the cards that hang for nothing. Each of them is held by somebody. By whom?", "So a count of holders is not enough. What is the real question about a card? And from where must you start to answer it?", "To walk the whole wall is right but slow, and in the rush people leave while you walk. Which cards have the best chance to be useless: the ones from an hour ago, or the ones from the last few customers? If you look only at the new ones, there is one more way that a new card can be held: by an old card. The program tells you when that thread is tied.", "def tied(card, other):\n    if card is not None and card not in young:\n        # remember this old card\n\ndef tidy(closed):\n    if closed:\n        # walk from hands() over everything, take down the rest\n    elif len(young) > 200:\n        start = hands()\n        # and what else can hold a young card?\n        # walk from there, but only over young cards.\n        # What is left alive is old from now on"], card: { name: "Garbage collection: reference counts, mark and sweep, generations", plain: "Counting holders is quick and simple, but cards that hold each other in a ring never reach zero. Walking from the roots and marking what you reach finds every ring, but it takes as long as there is live data. Most objects die young, so good collectors look at the young ones often and at everything rarely. A note about each old object that points to a young one, the write barrier, keeps that safe.", work: "CPython counts references and has a second collector for rings. The JVM and V8 walk from the roots, with a young and an old generation. Go walks everything, but does nearly all of it while the program goes on. A service with 40 GB of live objects and a long pause at every full collection has exactly tonight's problem. The usual cure is to make less garbage, or to keep less alive.", practise: "In Python, make two objects that point to each other, put a weakref.finalize on one, and delete both names. Watch when it runs: with gc.disable(), and after gc.collect(). Then find out what gc.get_threshold() says", say: "Why can a language with a garbage collector still leak memory? Give one example from a web server.", twist: "Our program stands still while you walk. Real collectors often mark a little at a time between two pieces of work. What can go wrong if the program moves a thread behind your back? Look up tri-colour marking." }, found: ["In the morning the wall is half empty, and the program has not noticed anything. That is the best thing one can say about this work.", "The oldest card hangs in the top row. Everything else can be reached from it. Yara reads it to you: \"Table of all words that have no word in the other language.\" Then she hangs it back, exactly as it was."],
  },
  {
    id: 'hot-path', place: 'office', storm: .4, words: ['Right and in time', 'Late or wrong', 'Jobs to come'],
    title: 'The same job again', job: 'Get every job done before its hour', need: [1, .97, .97], sizes: ['30 jobs', '800 jobs', '6,000 jobs, and the boxes change'], par: 477740,
    brief: ["The clerks of the house are gone, but their sheets are still here. A sheet has the steps for one kind of job: search the box for a number, multiply, say the result. Somebody has to do each step by hand, every time. Some jobs come once in a lifetime. Some come a thousand times in a night.", "In the corner stands a copper press. Give it steps and it cuts a plate, and a plate does those steps ten times faster. But cutting one takes 2,500 ticks and more. choose(job) says how a job is to be done: give back a list of steps, or a plate.", "The steps may be other steps than on the sheet. \"Only what the customer hears and what the bell does must be the same,\" says Yara. \"The same means the same.\" The old clerks left many steps that help nobody: sums of fixed numbers, and notes for a checker who retired long ago. And searching a box is slow even on a plate, unless you already know the place. In the rush some boxes are packed in a new way."], calls: [
      ['choose(job)', 'you write this', 'Return how this job is to be done: a list of steps, done by hand, or a plate'],
      ['job.name, job.steps, job.shape', 'part of a job', 'What kind of job it is, its steps, and a number that says how the things lie in its box. The same name always has the same steps'],
      ['cut_plate(steps)', '2,500 ticks and 60 a step', 'Cuts these steps into a copper plate and gives it back. A plate can be used again and again'],
      ['place(shape, field)', '5 ticks', 'The place of a thing, such as \'weight\', in all boxes of this shape'],
      ['(\'set\', x, a)', 'part of a sheet', 'Put a into x. Each step takes 20 ticks by hand and 2 on a plate, except get. Here and below, a and b are numbers or names, and x is a name'],
      ['(\'add\', x, a, b), sub, mul', 'part of a sheet', 'Put a + b, a - b or a * b into x'],
      ['(\'get\', x, field)', 'part of a sheet', 'Search the box for this field and put its number into x. 60 ticks, by hand and on a plate'],
      ['(\'peek\', x, place)', 'part of a sheet', 'Take the number at this place in the box, without looking what it is'],
      ['(\'say\', a), (\'sayif\', c, a)', 'part of a sheet', 'Say a number to the customer. sayif does it only if c is not 0'],
      ['(\'ring\', x)', 'part of a sheet', 'Ring the bell on the roof. x becomes the number of rings tonight'],
    ],
    driver: 'while _open():\n    _run(choose(_job()))\n',
    start: `# Every job has its sheet of steps. Do them.
def choose(job):
    return job.steps
`,
    setup(r, w) {
      const n = [30, 800, 6000][w], every = [2000, 420, 140][w], stay = [40000, 90000, 60000][w], hot = [2, 4, 6][w], names = JOBS.slice(), jobs: Job[] = [], real = new Map<Val, any>(), shapes: string[][] = [];
      const shape = (f: string[]) => { const others = shuffle(FIELDS.filter(x => !f.includes(x)), r.rnd).slice(0, 3); shapes.push(shuffle([...f, ...others], r.rnd)); return shapes.length - 1 };
      shuffle(names, r.rnd); const H = Array.from({ length: hot }, (_, i) => { const s = write(r, names[i], true, w, !i); return { s, from: w ? i * [0, .06, .1][w] : 0, shapes: [shape(s.fields)], turn: w === 2 && i % 2 ? .4 + i * .08 + r.rnd() * .1 : 2 } });
      const rare = write(r, names[hot], false, w), few: { s: Sheet; k: number }[] = []; let made = 0, t = 1000;
      for (let i = 0; i < n; i++) {
        const u = r.rnd(), p = i / n; let s: Sheet, k: number;
        if (u < [.7, .9, .9][w]) { const on = H.filter(h => h.from <= p), h = on[Math.floor(r.rnd() ** 1.3 * on.length)]; if (p > h.turn) { h.turn = 2; h.shapes.push(shape(h.s.fields)); h.shapes.push(shape(h.s.fields)) } s = h.s; k = h.shapes.length > 1 ? h.shapes[r.rnd() < .75 ? 1 : r.rnd() < .5 ? 0 : 2] : h.shapes[0] }
        else if (w === 2 && u < .95) { s = rare; k = shape(rare.fields) }
        else { if (!few.length || r.rnd() < .7) { const x = write(r, `${['odd', 'old', 'lost', 'late', 'small', 'strange'][made % 6]} job ${++made}`, false, w); few.push({ s: x, k: shape(x.fields) }); if (few.length > 12) few.shift() } const x = few[upto(r, 0, few.length - 1)]; s = x.s; k = x.k }
        const order = shapes[k], j: Job = { h: null as any, sheet: s, box: order.map(() => upto(r, 1, 400)), order, shape: k, at: t, due: t + stay, s: 0 }; j.h = new Host('job', { id: i + 1, name: s.name, steps: s.h, shape: k }); jobs.push(j); t += upto(r, Math.floor(every * .3), Math.ceil(every * 1.7));
      }
      r.world = { wave: w, jobs, shapes, at: 0, real, cur: null, rings: 0, wait: [] as number[], spent: new Map<string, number>(), plated: new Set<string>(), plates: 0, last: null as Step[] | null, lastName: '', nothing: 0, bad: null, told: new Map<any, boolean[]>() }; r.total = n; r.dawn = t + stay + 20000;
    },
    api: r => {
      const w = () => r.world;
      /** Reads the player's steps once and explains what cannot be a step. */
      const read = (vm: any, x: Val, f: string): Step[] => {
        if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', x === null || x === undefined ? `${f} got nothing. Give a list of steps${f[0] === 'c' && f[1] === 'h' ? ' or a plate' : ''}` : `${f} needs a list of steps, not ${typeName(x)}`); if (x.a.length > 400) raise('ValueError', 'that sheet has more than 400 steps');
        return x.a.map((s: Val, i: number) => { const a = s instanceof Tuple || s instanceof List ? s.a : null, o = a?.[0]; if (!a || typeof o !== 'string' || SIZE[o] !== a.length) raise('ValueError', `step ${i + 1} is ${vm.repr(s).slice(0, 40)}. A step looks like ('add', 'x', 'a', 2)`); a!.forEach((v: Val, j: number) => { if (typeof v !== 'string' && !(typeof v === 'number' && Number.isInteger(v))) raise('TypeError', `step ${i + 1}, ${vm.repr(s).slice(0, 40)}: ${vm.repr(v).slice(0, 20)} is not a name or a whole number`); if (j === 1 && o !== 'say' && o !== 'sayif' && typeof v !== 'string') raise('TypeError', `step ${i + 1}, ${vm.repr(s).slice(0, 40)}: the result needs a name`) }); if (o === 'peek') int(a![2], `the place in step ${i + 1}`, 0); return a as Step });
      };
      return {
        _open: () => r.left > 0,
        _job: vm => { const W = w(), j: Job = W.jobs[W.at++]; if (vm.now < j.at) { r.waited += j.at - vm.now; vm.sleep(j.at - vm.now) } W.cur = j; W.from = vm.now; let k = W.at; while (k < W.jobs.length && W.jobs[k].at <= vm.now) k++; W.wait.push(k - W.at); return j.h },
        cut_plate: (vm, [x]) => { const s = read(vm, x, 'cut_plate()'); r.spend(CUT + CUT1 * s.length); const h = new Host('plate', { steps: s.length }); w().real.set(h, s); w().plates++; r.emit('heat', { n: .5 }); return h },
        place: (_v, [k, f]) => { const W = w(), a = W.shapes[int(k, 'the shape', 0, W.shapes.length - 1)]; r.spend(5); if (typeof f !== 'string') raise('TypeError', `place() needs the name of a field, not ${typeName(f ?? null)}`); const i = a.indexOf(f); if (i < 0) raise('ValueError', `boxes of shape ${k} have no '${f.slice(0, 20)}'`); return i },
        _run: (vm, [x]) => {
          const W = w(), j: Job = W.cur, plate = W.real.get(x), steps: Step[] = plate ?? (x === j.sheet.h ? j.sheet.steps : read(vm, x, 'choose()')), road = j.sheet.name.length * 7 % 40, id = `job ${j.h.at.id}, '${j.sheet.name}',`;
          const go = (s: Step[], real: boolean) => { const v = new Map<any, number>(), out: string[] = []; let cost = 0, why = '', rings = W.rings, peeks = ''; const val = (n: any): number => typeof n === 'number' ? n : v.get(n) ?? (why ||= `used '${n}' before anything was put there`, 0);
            for (const [o, a, b, c] of s as any[][]) { cost += o === 'get' ? GET : plate && real ? PLATE : HAND; if (o === 'say') out.push(String(val(a))); else if (o === 'sayif') { if (val(a) !== 0) out.push(String(val(b))) } else if (o === 'ring') { v.set(a, ++rings); out.push('bell') } else if (o === 'set') v.set(a, val(b)); else if (o === 'get') { const i = j.order.indexOf(b); if (i < 0) why ||= `looked for '${b}', which is not in this box`; v.set(a, j.box[i] ?? 0) } else if (o === 'peek') { peeks ||= `Place ${b} in a box of shape ${j.shape} is '${j.order[b] ?? 'nothing'}'`; v.set(a, j.box[b] ?? 0) } else v.set(a, calc(o, val(b), val(c))) } return { out, cost, why, rings, peeks } };
          const got = go(steps, true), want = go(j.sheet.steps, false); W.rings = want.rings; if (plate) W.plated.add(j.sheet.name); r.spend(got.cost); W.spent.set(j.sheet.name, (W.spent.get(j.sheet.name) ?? 0) + vm.now - W.from); W.last = steps; W.lastName = j.sheet.name;
          if (got.why || got.out.join() !== want.out.join()) { j.s = 3; r.lost++; W.bad ??= { name: j.sheet.name, said: got.out, want: want.out, why: got.why || got.peeks }; r.blame(`${id} ${got.why || `should say ${want.out.join(', ')} and it said ${got.out.join(', ') || 'nothing'}`}${got.peeks && !got.why ? `. ${got.peeks}` : ''}`); r.emit('lost', { road }) }
          else if (vm.now > j.due) { j.s = 2; r.late++; r.blame(`${id} was ready ${vm.now - j.due} ticks too late, after ${W.wait[W.wait.length - 1]} other jobs had piled up`); r.emit('send', { road, late: true }) } else { j.s = 1; r.good++; r.emit('send', { road, late: false }) } return null;
        },
      };
    },
    view: r => {
      const w = r.world, top = [...w.spent].sort((a: any, b: any) => b[1] - a[1]).slice(0, 8) as [string, number][], s: Step[] = (w.last ?? []).slice(0, 80); let nd: boolean[] = w.told.get(w.last); if (w.last && !nd) { if (w.told.size > 50) w.told.clear(); w.told.set(w.last, nd = needed(w.last)) }
      const third: Panel = w.bad ? { kind: 'cells', label: `The first wrong job, '${w.bad.name}'${w.bad.why ? `. ${w.bad.why}`.slice(0, 58) : ''}`, v: [`it said ${w.bad.said.join(', ').slice(0, 34) || 'nothing'}`, `it should say ${w.bad.want.join(', ').slice(0, 34)}`], bad: [0], mark: [1] } : { kind: 'line', label: `Jobs waiting. Plates cut tonight: ${w.plates}`, v: w.wait.length ? w.wait.filter((_: number, i: number) => i % Math.ceil(w.wait.length / 75) === 0) : [0] };
      const times: Panel = { kind: 'bars', label: 'Where the time went, in thousand ticks, by kind of job. Bright: has a plate', v: top.map(t => Math.round(t[1] / 100) / 10), names: top.map(t => t[0]), mark: top.flatMap((t, i) => w.plated.has(t[0]) ? [i] : []) };
      return w.bad ? [third, times] : [times, { kind: 'grid', label: `The steps of the last job, ${w.lastName || 'none yet'}. Red: work for a result that nobody needs`, w: 20, v: s.length ? s.map((_, i) => nd[i] ? 1 : 3) : [0] }, third];
    },
    hints: ["The bars show where the night goes: a few kinds of job take nearly all of it. The red squares are steps of the last job that nobody needed. How often is each of them done?", "A plate pays for itself after some runs and not before. You cannot know the future of a job, but what does its past tell you? And a plate that peeks at a place is true for one way to pack a box. Which part of the job tells you the way?", "To make a sheet shorter, go through it twice. Forwards: keep the numbers you already know, put them into later steps, and drop the step that made them. A sayif with a known 0 never speaks. Backwards: a step is needed only if a later step still reads its result. The bell is different. A name can also get a second value: then the first one is gone.", "def choose(job):\n    key = (job.name, ...)\n    if key in plates:\n        return plates[key]\n    runs[key] = runs.get(key, 0) + 1\n    if runs[key] < ...:\n        return job.steps\n    steps = forwards(job.steps, job.shape)\n    plates[key] = cut_plate(backwards(steps))\n    return plates[key]\n\n# backwards: needed = set()\n# for step in reversed(steps):\n#     say, sayif, ring: always stay\n#     else: stays only if its x is in needed\n#     a step that stays: take x out of needed FIRST,\n#     then put in the names it reads"], card: { name: "Just-in-time compiling: hot paths, constant folding, dead code, inline caches", plain: "Run everything the slow way first and count. Translate only what turns out to be hot, because translating costs time too. Before that, work out what is already known and drop what nobody reads. Guess that the next object looks like the last one, use its place directly, and keep one version for each look.", work: "The JVM, V8 and PyPy do this. V8 calls the packing of an object a hidden class, and code made for one hidden class checks it before it reads the place. If the check fails, the engine falls back to slow code. That is why a hot loop gets slower when it sees many kinds of objects. Our numbers are simplified: the press never stops you, and a real compiler often works on another thread.", practise: "Run dis.dis() on a function that returns 60 * 60 * 24 and see what is left of it. Then call a small function a few thousand times and compare with dis.dis(f, adaptive=True)", say: "A service is slow for the first two minutes after each deploy, and then fast. What could be the reason, and what would you do?", twist: "One kind of job here has a new shape nearly every time. V8 calls such a place megamorphic. Your plates were useless for it. Could one plate with get in it still pay? And if you never know whether a job comes again, how many slow runs should you accept? Look up the ski rental problem." }, found: ["The press is still warm at sunrise. You used it for a handful of jobs, and those were nearly all of the night.", "On the back of a sheet a clerk has written: \"I have asked three times whether anybody reads the note for the checker. Nobody answered. I will go on writing it until they do.\" The date is nineteen years old."],
  },
  {
    id: 'any-pattern', place: 'network', storm: .5,
    title: 'One bad rule', job: 'Say for each letter if its rule fits somewhere', need: [1, .97, .98], sizes: ['24 short letters', '90 letters, up to 60 characters', '220 letters, up to 130 characters'], par: 571126,
    brief: ["Letters for the translators come in from the whole coast. The harbour office has sent rules, so that each letter finds the right desk. A rule is a short pattern, and the only question is: does it fit somewhere in the letter?", "In a rule each character stands for itself, and a dot stands for any one character. A mark speaks about the one character before it: ? means that it may be missing, * means any number of them, also none, and + means one or more. So the rule fer+y fits in \"the ferry is late\", and l.*e fits there too.", "You can only look at one character of a letter at a time, and each look costs a tick. The rules look harmless. \"A rule is a rule,\" says Yara. \"It means what it says. How long you need to find that out is your own affair.\" One letter waits while you read another."], calls: [
      ['is_open()', 'free', 'True while letters are still coming or waiting'], ['wait()', '1 tick', 'Sleep until the tray has a letter'], ['take()', '2 ticks', 'Pick up the oldest letter. It has .rule and .size, the number of characters in it'],
      ['look(letter, place)', '1 tick', 'The character at this place, from 0 to letter.size - 1'],
      ['answer(letter, value)', '10 ticks', 'True if the rule fits anywhere in the letter, or else False'],
    ],
    start: `def fits(letter, i, rule):
    """Does the rule fit the letter from place i on?"""
    if rule == '':
        return True
    here = i < letter.size and rule[0] in ('.', look(letter, i))
    mark = rule[1:2]
    if mark == '?':
        return (here and fits(letter, i + 1, rule[2:])) or fits(letter, i, rule[2:])
    if mark == '*':
        return (here and fits(letter, i + 1, rule)) or fits(letter, i, rule[2:])
    if mark == '+':
        return here and fits(letter, i + 1, rule[0] + '*' + rule[2:])
    return here and fits(letter, i + 1, rule[1:])

while is_open():
    wait()
    letter = take()
    answer(letter, any(fits(letter, i, letter.rule) for i in range(letter.size)))
`,
    setup(r, w) {
      const n = [24, 90, 220][w], every = [600, 3500, 8000][w], stay = [20000, 30000, 80000][w], heavy = w ? HEAVY.slice(0, w === 1 ? 3 : 5).flatMap(f => (w === 1 ? [6] : [5, 8]).map(k => f(k))) : [], rules = RULES[w], seen = new Set<string>(); let t = 300;
      const say = (len: number) => { let s = ''; while (s.length < len) s += (s ? ' ' : '') + WORDS[upto(r, 0, WORDS.length - 1)]; return s.slice(0, len) };
      /** A text that the rule fits. */
      const model = (rule: string) => pieces(rule).map(p => (p.c === '.' ? 'e' : p.c).repeat(p.m === '*' ? upto(r, 0, 3) : p.m === '+' ? upto(r, 1, 3) : p.m === '?' ? +(r.rnd() < .3) : 1)).join('');
      for (let i = 0; i < n; i++) {
        const len = [upto(r, 8, 20), upto(r, 25, 60), upto(r, 80, 130)][w], bad = heavy.length && r.rnd() < [0, .14, .28][w]; let rule: string, text: string;
        if (bad) { const [a, c] = heavy[upto(r, 0, heavy.length - 1)]; rule = a; const u = r.rnd(); if (u < .75) { const head = say(upto(r, 4, 9)).replace(/[=xkbz]/g, 'e') + ' '; text = head + (c ? c.repeat(len).slice(0, len - head.length) : say(len - head.length)); if (u < .6) { const m = model(rule); text = text.slice(0, len - m.length) + m } } else { const m = u < .9 ? model(rule) : '', at = upto(r, 0, Math.max(0, len - m.length)); text = say(at) + m + say(Math.max(0, len - at - m.length)) } }
        else { rule = rules[upto(r, 0, rules.length - 1)]; const m = r.rnd() < .45 ? model(rule) : '', at = upto(r, 0, Math.max(0, len - m.length)); text = say(at) + m + say(Math.max(0, len - at - m.length)) }
        const l = question(r, t, t + stay, upto(r, 0, 39), { rule, size: text.length }, fits(rule, text)); (r.world.text ??= new Map()).set(l, text); t += Math.round(every * (.5 + r.rnd()));
      }
      Object.assign(r.world, { cur: null, looks: [] as number[], at: -1, hist: [] as number[], bad: '' }); r.dawn = t + stay + 10000;
    },
    api: r => ({
      look: (_v, [h, p]) => { const w = r.world, l = r.held(h, 'look'), s: string = w.text.get(l), i = int(p, 'the place', 0, s.length - 1); if (w.cur !== l) { w.cur = l; w.looks = Array(s.length).fill(0) } r.spend(1); w.looks[i]++; w.at = i; return s[i] },
      answer: (vm, a) => { const w = r.world, l = r.byHost.get(a[0]), b = r.lost; if (a[1] !== true && a[1] !== false) raise('TypeError', `answer() needs True or False, not ${vm.repr(a[1] ?? null).slice(0, 30)}`); const x = answer(r)(vm, a); if (l) { if (w.cur === l) w.hist.push(w.looks.reduce((s: number, k: number) => s + k, 0)); if (r.lost > b && !w.bad) { const s: string = w.text.get(l); w.bad = `Letter ${l.h.at.id}: '${String(l.h.at.rule).slice(0, 16)}' ${a[1] ? 'does not fit, and you said it does' : 'fits, and you said it does not'}`; w.badText = s; w.badRule = l.h.at.rule } } return x },
    }),
    view: r => {
      const w = r.world, s: string = w.cur ? w.text.get(w.cur) : '', from = Math.max(0, Math.min(w.at - 14, s.length - 28)), part = s.slice(from, from + 28), k = Math.ceil(w.looks.length / 60) || 1, sum = Array.from({ length: Math.ceil(w.looks.length / k) }, (_, i) => Math.max(...w.looks.slice(i * k, i * k + k)));
      return [{ kind: 'cells', label: w.cur ? `Letter ${w.cur.h.at.id}, rule ${String(w.cur.h.at.rule).slice(0, 40)}. Bright: where you look now` : 'No letter under the glass', v: [...part].map(c => c === ' ' ? null : c), mark: [w.at - from], bad: [...part].flatMap((_, i) => w.looks[from + i] > 60 ? [i] : []) },
      { kind: 'bars', label: `Looks at each place of this letter, first to last. In all ${w.looks.reduce((a: number, b: number) => a + b, 0)} for ${s.length} characters`, v: sum.length ? sum : [0], max: Math.max(12, ...sum), bad: sum.flatMap((x, i) => x > 60 ? [i] : []) },
      w.bad ? { kind: 'cells', label: `First wrong answer. ${w.bad}`, v: [w.badRule] } : { kind: 'line', label: 'Looks that each of the last letters needed. The newest is on the right', v: w.hist.length ? w.hist.slice(-60) : [0] }] as Panel[];
    },
    hints: ["Watch the bars when everything stops. One letter of 130 characters, and how often does your code look at the same place? Which rule is it?", "The program tries one way through the rule to the end, then goes back and tries the next. With o?o?o?o? there are very many ways. But two ways that stand at the same character of the letter and at the same place of the rule: can they end differently?", "So it does not matter how you came to a place, only where you are. Read the letter once, from first to last, and keep all the places in the rule where you could be now. A place whose character may be missing also puts you on the next place, and perhaps on the one after it. And in every step the rule may also begin.", "places = set()          # numbers from 0 to len(parts)\nenter(places, 0)\nfor i in range(letter.size):\n    c = look(letter, i)\n    after = set()\n    enter(after, 0)     # it may begin here too\n    for p in places:\n        want, mark = parts[p]\n        if want == c or want == '.':\n            ...         # where can we be after c?\n    places = after\n# it fits if len(parts) was ever in places\n\n# enter(places, p) adds p, and p + 1 too if\n# part p may be left out, and so on"], card: { name: "Regular expressions as automata, and catastrophic backtracking", plain: "A pattern is a small machine with a few places. Read the text once and follow all places at the same time. The time is then at most the length of the text times the length of the pattern. A matcher that tries one way after the other can need a number of tries that doubles with each extra ?.", work: "Python's re, Java and JavaScript try one way after the other. RE2, Go and Rust's regex follow all places at once, and for that they give up back references. In July 2019 one pattern with .*.*=.* in a firewall rule used up the processors of Cloudflare around the world for about half an hour. Attacks with such texts are called ReDoS. Never run a pattern from a stranger without a time limit or such an engine.", practise: "LeetCode 10 (Regular Expression Matching) and 44 (Wildcard Matching). Then time re.match('(a+)+b', 'a' * n) in real Python for n from 18 to 26", say: "A colleague fixes the slow pattern by cutting off after 1,000 steps and answering no. When is that dangerous?", twist: "Give each set of places a number and remember which character leads from set to set. Then each character costs one lookup, and you have a deterministic automaton. How many sets can a pattern with n places have at worst? Real engines build only the ones they meet." }, found: ["All letters lie on the right desks. The harbour office asks whether you have changed the rules. \"No,\" says Yara, and that is all she says.", "At the bottom of the pile is a letter without a rule. It says: \"To whoever reads this first, thank you for reading it only once.\""],
  },
  {
    id: 'the-translators', place: 'office', boss: true, storm: .8, words: ['Right and in time', 'Wrong or late', 'Still to come'],
    title: 'The translators', job: 'Turn programs into steps for the machine', need: [1, .95, .97], sizes: ['10 short programs', '60 programs, some with a mistake', '150 programs, and few beats'], par: 239763,
    brief: ["The big translating machine stands in the hall, and the whole street has brought its programs. They are written in Plain, the smallest language of this house. The machine does not understand Plain. It knows thirteen small steps and a pile of values. translate(program) stands between them.", "Plain has one order on each line. let coins = 3 * (4 + 2) keeps a value under a name. say coins says it. while i < 10 repeats all lines down to its end as long as the value is not 0. if has an end too, and sometimes an else. In a sum there are whole numbers, texts such as \"too late\", names, brackets, the word ask, and the signs < <= == + - *. The star comes before plus and minus, and those come before < <= ==. Signs of the same kind go from left to right. ask is the next number that the customer calls out while the machine runs, so nobody knows it before. Spaces between words may be missing, and lines may begin with some.", "A program may have one mistake. Then give the number of its line, before anything runs: a sum that cannot be read, a name that no earlier line has made with let, or numbers and texts mixed up. All signs need two numbers, only == also takes two texts. What a name holds first, a number or a text, it must hold for ever.", "The machine is old and gives each program only so many beats. In the rush there are just enough for somebody who never lets it work out 60 * 24 twice. \"You mean the same as the program, or you mean something else,\" says Yara. \"There is nothing between.\""], calls: [
      ['translate(program)', 'you write this', 'Return a list of steps. If there is a mistake, return the number of its line instead. The first line is 1'],
      ['program.text', 'part of a program', 'The whole program, with a line break after each line'],
      ['program.limit', 'part of a program', 'How many beats it may use. Each step that the machine does takes one beat'],
      ['(\'push\', value)', 'part of a list', 'Put a number or a text on the pile'],
      ['(\'ask\',)', 'part of a list', 'Put the next number that the customer calls out on the pile'],
      ['(\'load\', name), (\'store\', name)', 'part of a list', 'Put the value of a name on the pile, or take the top of the pile and keep it under the name'],
      ['(\'add\',), sub, mul', 'part of a list', 'Take two numbers from the pile and put the result back. The upper one is the right side'],
      ['(\'less\',), atmost, same', 'part of a list', 'The same for <, <= and ==. The result is 1 or 0'],
      ['(\'jump\', place)', 'part of a list', 'Go on at this place in the list of steps. The first step is place 0. The place after the last step ends the program'],
      ['(\'unless\', place)', 'part of a list', 'Take the top of the pile. If it is 0, go to this place'],
      ['(\'say\',)', 'part of a list', 'Take the top of the pile and say it'],
    ],
    driver: 'while _open():\n    _run(translate(_program()))\n',
    start: `# Only the lines with let and say, and everything from left to right.
STEPS = {'+': ('add',), '-': ('sub',), '*': ('mul',)}

def value(word):
    if word == 'ask':
        return ('ask',)
    return ('push', int(word)) if word.isdigit() else ('load', word)

def translate(program):
    steps = []
    for line in program.text.split('\\n'):
        words = line.split()
        if not words or words[0] not in ('let', 'say'):
            continue
        first = 1 if words[0] == 'say' else 3
        steps.append(value(words[first]))
        for i in range(first + 1, len(words) - 1, 2):
            steps.append(value(words[i + 1]))
            steps.append(STEPS.get(words[i], ('add',)))
        steps.append(('say',) if words[0] == 'say' else ('store', words[1]))
    return steps
`,
    setup(r, w) {
      const n = [10, 60, 150][w], every = [1500, 6000, 7000][w], stay = [20000, 40000, 40000][w], ps: Prog[] = []; let t = 500;
      for (let i = 0; i < n; i++) {
        let p: Partial<Prog> | null = i > 9 && w && r.rnd() < .25 ? ps[upto(r, Math.max(0, i - 30), i - 1)] : null;
        const bad = w > 0 && r.rnd() < [0, .25, .28][w]; while (!p) {
          const lines = compose(r, w === 1 && !bad && i % 3 === 0 ? 0 : w); if (bad) spoil(r, lines, w); if (lines.some(l => l.trim().length > 37)) continue; // a longer line cannot be read on the board
          const where: number[] = [], s = translate(lines, true, where), asks = Array.from({ length: 60 }, () => upto(r, 1, 60));
          if (typeof s === 'number') { if (bad) p = { lines, wrong: s, out: [], from: [], limit: upto(r, 150, 1800), asks } ; continue } if (bad) continue; const d = drive(s, 50000, asks), raw = drive(translate(lines, false) as Op[], 50000, asks); if (d.why || raw.why || d.beats > 2500) continue; if (w === 2 && raw.beats < d.beats * 1.35) continue;
          p = { lines, asks, wrong: 0, out: d.out, from: d.by.map(i => where[i]), limit: w === 2 ? Math.ceil(d.beats * 1.15) + 4 : Math.ceil(raw.beats * 1.6) + 20 };
        }
        const q: Prog = { ...p as Prog, at: t, due: t + stay, s: 0 }; q.text = q.lines.join('\n'); q.h = new Host('program', { id: i + 1, text: q.text, limit: q.limit }); ps.push(q); t += Math.round(every * (.5 + r.rnd()));
      }
      r.world = { wave: w, ps, at: 0, cur: null, hist: [] as number[], red: [] as number[], show: null, stuck: false }; r.total = n; r.dawn = t + stay + 20000;
    },
    api: r => {
      const w = () => r.world;
      const read = (vm: any, x: Val): Op[] => { if (!(x instanceof List)) raise('TypeError', x === null || x === undefined ? 'translate() gave nothing back. Return a list of steps, or the number of a line' : `translate() must return a list of steps or the number of a line, not ${typeName(x)}`); if (x.a.length > 5000) raise('ValueError', 'that is more than 5,000 steps');
        return x.a.map((s: Val, i: number) => { const a = s instanceof Tuple || s instanceof List ? s.a : null, o = a?.[0], q = vm.repr(s).slice(0, 40); if (!a || typeof o !== 'string' || !(o in OPN)) raise('ValueError', `step ${i} is ${q}, and the machine does not know it. A step looks like ('push', 5) or ('add',)`); if (OPN[o as string] !== a!.length) raise('ValueError', `step ${i} is ${q}. '${o}' needs ${OPN[o as string] === 1 ? 'nothing after it' : 'exactly one thing after it'}`); const v = a![1];
          if (o === 'jump' || o === 'unless') int(v, `the place in step ${i}, ${q},`, 0, x.a.length); else if (o === 'load' || o === 'store') { if (typeof v !== 'string') raise('TypeError', `step ${i}, ${q}: a name is a text`) } else if (o === 'push' && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') raise('TypeError', `step ${i}, ${q}: only whole numbers and texts can lie on the pile`); return typeof v === 'boolean' ? [o, +v] as Op : a as Op }) };
      return {
        _open: () => r.left > 0,
        _program: vm => { const W = w(), p: Prog = W.ps[W.at++]; if (vm.now < p.at) { r.waited += p.at - vm.now; vm.sleep(p.at - vm.now) } W.cur = p; return p.h },
        _run: (vm, [x]) => {
          const W = w(), p: Prog = W.cur, road = W.at % 40, id = `program ${W.at}`, line = typeof x === 'number' ? x : 0, steps = line ? [] : read(vm, x), d = line ? { out: [], by: [], beats: 0, why: '', heat: [], at: -1 } : drive(steps, p.limit, p.asks); r.spend(d.beats + 5); let why = '', red = p.wrong - 1;
          if (p.wrong) { if (line !== p.wrong) why = line ? `has its mistake in line ${p.wrong}, not in line ${line}` : `has a mistake in line ${p.wrong}, and nobody said so` } else if (line) why = `has no mistake, but you said line ${line}`; else if (d.why) { why = d.why; const o = steps[d.at]; red = o?.[0] === 'load' ? p.lines.findIndex(l => l.includes(String(o[1]))) : -1 } else if (d.out.length !== p.out.length || d.out.some((v, i) => v !== p.out[i])) { const i = p.out.findIndex((v, i) => v !== d.out[i]); red = p.from[i] ?? -1; why = i < 0 ? `said ${d.out.length} things instead of ${p.out.length}` : `should say ${p.out[i]} as number ${i + 1}, and it said ${d.out[i] ?? 'nothing'}` }
          W.hist.push(p.wrong ? 0 : Math.min(130, Math.round(100 * d.beats / p.limit))); if (!W.stuck) W.show = { p, red, steps, heat: d.heat, at: d.at, why, id }; if (why) { W.stuck = true; W.red.push(W.hist.length - 1); r.lost++; r.blame(`${id} ${why}`); r.emit('lost', { road }) } else if (vm.now > p.due) { r.late++; r.blame(`${id} was ready ${vm.now - p.due} ticks too late`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) } return null;
        },
      };
    },
    view: r => {
      const w = r.world, s = w.show, cut = Math.max(0, w.hist.length - 50); if (!s) return [{ kind: 'bars', label: 'No program has run yet', v: [0] }];
      const p: Prog = s.p, st: Op[] = s.steps, jam = s.at >= 0, hot = jam ? s.at : s.heat.indexOf(Math.max(0, ...s.heat)), a = Math.max(0, Math.min(s.red - 1, p.lines.length - 3)), b = Math.max(0, Math.min(jam ? hot - 5 : hot, st.length - 8)), part = st.slice(b, b + 8), waste = new Set<number>(); part.forEach((o, i) => { if (DO[o[0]] && i > 1 && part[i - 1][0] === 'push' && part[i - 2][0] === 'push') for (const j of [i - 2, i - 1, i]) waste.add(j) });
      const title = `${s.id[0].toUpperCase() + s.id.slice(1)} ${s.why || (p.wrong ? `has its mistake in line ${p.wrong}, and you found it` : 'went well')}`, lines: Panel = { kind: 'cells', label: title, v: p.lines.slice(a, a + 3).map((l, i) => `${a + i + 1} ${l.trim()}`), ...s.why ? { bad: [s.red - a] } : { mark: [s.red - a] } };
      const steps: Panel = { kind: 'cells', label: jam ? `${s.red < 0 ? title + '. ' : ''}It stopped at the red step, place ${s.at}` : `${title}. Its busiest steps. Red: a sum of fixed numbers`, v: part.length ? part.map(o => `${o[0]} ${o[1] ?? ''}`.trim().slice(0, 13)) : [null], bad: jam ? [hot - b] : [...waste] };
      const bars: Panel = { kind: 'bars', label: 'Beats used, in percent of the limit. Red: wrong or not finished', v: w.hist.length ? w.hist.slice(cut) : [0], limit: 100, max: 130, bad: w.red.filter((i: number) => i >= cut).map((i: number) => i - cut) };
      // Two panels at a time, so that whole lines of a program can be read.
      return s.red < 0 ? [steps, bars] : jam ? [lines, steps] : [lines, bars];
    },
    hints: ["Look at the first program that went wrong. The board shows the line, or the step where the machine stopped, or its busiest steps. Is a word cut wrongly, is a sum done in the wrong order, or does a jump go to the wrong place? Mend one kind of fault at a time.", "Four small parts are easier than one big one: cut the line into words, read the sum with its order of signs, look whether the kinds agree, write the steps. For the steps of a sum: what does the machine need on its pile before it can do add?", "One function for each level of signs: the level of plus asks the level of the star for its values, and that one asks for a number, a name or a bracket. For while and if you do not know the place of the end yet. Leave a hole, remember where it is, and fill it when the end comes. If both sides of a sign are fixed numbers, you can do the sum yourself, now, once. But a name is not a fixed number: a loop may change it later.", "def value(level):\n    left = value(level + 1)\n    while next word is a sign of this level:\n        right = value(level + 1)\n        # kinds must agree, or it is a mistake\n        # both a single push? then one push\n        # else: left steps, right steps, the sign\n    return left\n\n# while: top = len(steps), the test,\n#        then a hole for ('unless', ...)\n# end:   ('jump', top), then fill the hole\n# After each line: is there a word left over?"], card: { name: "A compiler: tokens, parser, type check, code generation, constant folding", plain: "Text becomes words, words become a tree or go straight to steps, the kinds are checked, and what is already known is worked out before the program runs. Each part is small. The strength is in the order of the parts, and in the promise that the meaning never changes.", work: "CPython does the same when it loads a file: words, tree, bytecode for a stack machine, with fixed sums already done. SQL databases, template engines, spreadsheet formulas and rule engines in trading systems have small compilers inside. Once you have written one, an error message about a line and a column is no longer magic. Plain is much smaller than a real language: no functions, no lists, one mistake at a time.", practise: "LeetCode 224 (Basic Calculator) and 227 (Basic Calculator II). Then run python -m dis on a small file of your own and find the jump of each loop", say: "Where would you add functions to this language: what changes in the reader, in the check, in the steps and in the machine?", twist: "Put break into Plain: one loop can then have many holes. Then look at i * 60 * 24. Read from left to right, no two fixed numbers stand side by side. Why may you still fold it with whole numbers, and why not with floats?" }, found: ["The last program says its last line, and the machine goes quiet in the right way: it is finished, not broken. People stand in the hall and read their own words, which now do something.", "Yara takes you to the window in the attic. Far out the light blinks. The translators have fought about this message for years, she says, because every one of them wanted it to mean something beautiful. \"I only wanted to know what it says. I have one word. I am sure of it, so I will tell you.\"", "The twelfth word is RIVER."],
  },
];
