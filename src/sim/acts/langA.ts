import { Dict, List, PSet, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import { rng, type Letter, type Night, type Panel, type Run } from '../run.ts';
import { int, shuffle } from '../kit.ts';

type Rnd = () => number;
const pick = <T>(rnd: Rnd, a: readonly T[]): T => a[Math.floor(rnd() * a.length)], between = (rnd: Rnd, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const items = (x: Val): Val[] | null => x instanceof List || x instanceof Tuple ? x.a : null;
const span = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i), clip = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s;
/** Python values out of plain ones, with small tuples inside. */
const tup = (...a: Val[]) => new Tuple(a), dict = (m: Map<string, Val>) => { const d = new Dict(); for (const [k, v] of m) d.m.set(k, [k, v]); return d };
/** Ticks of work since the last time somebody asked. */
const spent = (r: Run) => { const b = r.vm.now - r.waited, d = b - (r.world.mark ?? 0); r.world.mark = b; return d };
/** Counts one finished letter. An empty reason means that it was right. */
const settle = (r: Run, l: Letter, why: string) => { if (why) { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road) };
type Bar = { v: number; bad: boolean };
const effort = (label: string, a: Bar[], limit: number): Panel => ({ kind: 'bars', label, v: a.map(x => Math.min(x.v, limit * 3)), max: limit * 3, limit, bad: a.flatMap((x, i) => x.bad ? [i] : []) });
/** The one to show on the board: the newest that went wrong, or else the newest. */
const show = <T>(r: Run, x: T, wrong: boolean) => { if (wrong || !r.world.wrong) { r.world.shown = x; r.world.wrong = wrong } };

// ---- into-words ----
type Piece = { kind: string; s: string; line: number; at: number };
const WORDS = ['do', 'if', 'or', 'and', 'not', 'let', 'is', 'end', 'to', 'in'];
/** '.' and '...' are marks, but '..' is not. '=' and '=/=' are, but '=/' is not. */
const MARKS = ['.', '...', '<', '<-', '<->', '<=', '-', '->', '=', '==', '=/=', '>', '>=', '+', '*', '/', '(', ')', ',', ':'];
const isDigit = (c = '') => c >= '0' && c <= '9' && c !== '', isLetter = (c = '') => /^[A-Za-z]$/.test(c);
const cutUp = (text: string): Piece[] => {
  const out: Piece[] = []; text.split('\n').forEach((s, n) => {
    for (let i = 0; i < s.length;) {
      const c = s[i]; let j = i, kind = ''; if (c === ' ') { i++; continue } if (c === '#') break;
      if (isDigit(c)) { kind = 'number'; while (isDigit(s[j])) j++; if (s[j] === '.' && isDigit(s[j + 1])) { j++; while (isDigit(s[j])) j++ } }
      else if (isLetter(c)) { while (isLetter(s[j]) || isDigit(s[j]) || s[j] === '_') j++; kind = WORDS.includes(s.slice(i, j)) ? 'word' : 'name' }
      else if (c === '"' && s.indexOf('"', i + 1) > 0) { kind = 'text'; j = s.indexOf('"', i + 1) + 1 }
      else { kind = 'bad'; j = i + 1; for (let k = 3; k; k--) if (MARKS.includes(s.slice(i, i + k)) && i + k <= s.length) { kind = 'mark'; j = i + k; break } }
      out.push({ kind, s: s.slice(i, j), line: n + 1, at: i + 1 }); i = j;
    }
  }); return out;
};
const THINGS = ['dock', 'order', 'note', 'letter', 'island', 'ending', 'inlet', 'tonnes', 'doors', 'crane', 'tide', 'bell', 'gate', 'pier_2', 'rope', 'iffy', 'andrew', 'notch', 'ore', 'isle'], PLAIN = ['crane', 'tide', 'bell', 'gate', 'rope', 'harbour', 'wind', 'barrel'];
const SAID = ['"pier 3"', '"crate #7"', '"do not open"', '"fish, mostly"', '"3...7"', '"a -> b"', '"Bo\'s hat"', '"if in doubt"', '""'], REMARKS = ['# ask Bo first', '# do not do this twice', '# "borrowed" from pier 2', '# worked on Tuesday', '# TIDE =/= TIME', '# see the other note', '# sorry', '# 3.5 is a guess'], ODD = ['§', '?', '!', '@', '~', '%', '^'];
/** One line of a note. In the first wave everything stands apart, with a blank between any two pieces. */
const lineOf = (rnd: Rnd, w: number): string => {
  const T = w ? THINGS : PLAIN, n = () => pick(rnd, T), num = () => rnd() < .5 ? String(between(rnd, 1, 90)) : `${between(rnd, 0, 40)}.${between(rnd, 1, 9)}`, u = rnd();
  if (!w) return pick(rnd, [() => `let ${pick(rnd, ['crane', 'tide', 'rope'])} = ${between(rnd, 1, 90)}`, () => `if ${pick(rnd, ['tide', 'wind'])} <= ${num()} do ring "bell"`, () => `gate <- ${num()}   # slowly`, () => `bell -> "harbour"`, () => `rope == barrel`])();
  const sp = () => rnd() < .45 ? '' : ' ', op = () => pick(rnd, ['+', '-', '*', '/']), cmp = () => pick(rnd, ['<', '<=', '==', '=/=', '>=', '>']);
  const s = pick(rnd, [
    () => `let ${n()}${sp()}=${sp()}${num()}${sp()}${op()}${sp()}${n()}`, () => `if ${n()}${sp()}${cmp()}${sp()}${num()} do ring ${pick(rnd, SAID)}`, () => `ring ${between(rnd, 1, 4)}${sp()}...${sp()}${between(rnd, 5, 9)} to ${n()}`, () => `${n()}${sp()}<-${sp()}${n()}${sp()}${op()}${sp()}${num()}`,
    () => `if ${n()}<-${between(rnd, 2, 9)} or not ${n()} do ${n()}(${num()},${pick(rnd, SAID)})`, () => `${n()}${sp()}<->${sp()}${n()}`, () => `lift(${n()}, ${between(rnd, 2, 80)}km)`, () => `${n()}.to${sp()}=${sp()}${pick(rnd, SAID)}`, () => `if ${n()}${sp()}=/=${sp()}${n()} and ${n()}${sp()}<${sp()}${num()} end`, () => `${n()}=-${num()}`, () => `do ${n()}: ${n()} ${pick(rnd, SAID)}, ${pick(rnd, SAID)}`,
  ])(); const t = u < .06 ? s + pick(rnd, ODD) : u < .1 ? s + ' "' + pick(rnd, ['fish', 'mind the step', 'to be continued']) : u < .13 ? `${n()}${pick(rnd, ODD)}${n()}` : s; return ' '.repeat(pick(rnd, [0, 0, 2, 4])) + t + (rnd() < .22 ? sp() + ' ' + pick(rnd, REMARKS) : '');
};
type Note = { id: number; text: string; lines: string[]; P: Piece[]; star: number };
type Cut = { n: Note; mine: { kind: string; s: string; line: number; at: number }[]; i: number; late: number };

// ---- what-binds ----
type Knot = { m: string; i: number; lo: number; hi: number; a: Knot[] };
type Side = 'left' | 'right';
type Table = { binds: Map<string, [number, Side]>; front: Map<string, number> };
/** The tree of a row of pieces, or the place of the first piece that cannot stand where it stands. */
const treeOf = (t: string[], T: Table): { tree: Knot | null; bad: number } => {
  let i = 0; const stop = {};
  const one = (): Knot => { const p = t[i], lo = i; if (p === undefined) throw stop; if (p === '(') { i++; const e = all(0); if (t[i] !== ')') throw stop; i++; return e } const f = T.front.get(p); if (f !== undefined) { i++; const a = all(f); return { m: p, i: lo, lo, hi: a.hi, a: [a] } } if (p === ')' || T.binds.has(p)) throw stop; i++; return { m: p, i: lo, lo, hi: lo, a: [] } };
  const all = (least: number): Knot => { let l = one(); for (; ;) { const b = T.binds.get(t[i]); if (!b || b[0] < least) return l; const at = i++, q = all(b[1] === 'left' ? b[0] + 1 : b[0]); l = { m: t[at], i: at, lo: l.lo, hi: q.hi, a: [l, q] } } };
  try { const tree = all(0); if (i < t.length) throw stop; return { tree, bad: -1 } } catch (e) { if (e !== stop) throw e; return { tree: null, bad: i } }
};
const GOODS = ['salt', 'rope', 'tar', 'oil', 'fish', 'hay', 'ice', 'coal', 'iron', 'net', 'wine', 'wool', '2', '3', '5', '8', '40'], SIGNS = ['+', '-', '*', '/', '^', '&', '|', '<', '=', '@', '~', '%'];
const tableOf = (rnd: Rnd, w: number): Table => {
  if (!w) return { binds: new Map([['+', [1, 'left']], ['-', [1, 'left']]] as [string, [number, Side]][]), front: new Map() };
  const signs = shuffle(SIGNS.slice(), rnd) as string[], n = [0, 4, 6][w], at = shuffle(span(1, 13), rnd).slice(0, n + 2).sort((a, b) => a - b) as number[], fronts = shuffle(span(1, n + 2), rnd).slice(0, 2) as number[], binds = new Map<string, [number, Side]>(), front = new Map<string, number>(); let k = 0;
  at.forEach((s, i) => { if (fronts.includes(i)) return; const side: Side = i && rnd() < .4 ? 'right' : 'left'; for (let j = i ? between(rnd, 1, 2) : 2; j && k < signs.length; j--) binds.set(signs[k++], [s, side]) });
  // One mark can stand between two things and also in front of one.
  front.set('not', at[fronts[0]]); front.set(rnd() < .7 ? pick(rnd, [...binds.keys()]) : '!', at[fronts[1]]); return { binds, front };
};
const rowOf = (rnd: Rnd, w: number, n: number, T: Table): string[] => {
  const B = [...T.binds], low = Math.min(...B.map(b => b[1][0])), main = B.filter(b => b[1][0] === low), F = [...T.front], out: string[] = [];
  const thing = (prev: number, deep: number, room: number) => {
    let s = prev; while (w && rnd() < .14) { const f = F.filter(x => x[1] > s); if (!f.length) break; const [m, k] = pick(rnd, f); out.push(m); s = k }
    if (w && deep < 5 && room > 6 && rnd() < .16) { out.push('('); row(deep + 1, between(rnd, 2, Math.min(9, room >> 1))); out.push(')') } else out.push(pick(rnd, GOODS));
  };
  const row = (deep: number, k: number) => { let s = 0; const top = out.length; for (let i = 0; deep ? i < k : out.length - top < k; i++) { if (i) { const [m, [x]] = w > 1 && rnd() < .5 ? pick(rnd, main) : pick(rnd, B); out.push(m); s = x } thing(s, deep, k * 2) } };
  row(0, n); return out;
};
const spoil = (rnd: Rnd, t: string[], T: Table): string[] => { for (; ;) { const a = t.slice(), i = Math.floor((.15 + rnd() * .85) * a.length), u = rnd(); if (u < .4) a.splice(i, 1); else if (u < .6) a.splice(i, 0, pick(rnd, GOODS)); else if (u < .8) a.splice(i, 0, pick(rnd, [...T.binds.keys()])); else a.splice(i, 0, pick(rnd, ['(', ')'])); if (treeOf(a, T).bad >= 0) return a } };
type Order = { id: number; t: string[]; T: Table; tree: Knot | null; bad: number };
type Drawn = { m: string; a: Drawn[] };
type Read = { o: Order; why: string; bad: boolean; draw: Drawn | null; mine: number; right: number; lo: number; hi: number; late: number; front?: boolean; mineFront?: boolean };
/** How many pieces a tree of the player's holds. It never looks at more than 3,000. */
const sizeOf = (x: Val): number => { let n = 0; const q: Val[] = [x]; while (q.length && n < 3000) { const y = q.pop(), a = items(y); n++; if (a) q.push(...a.slice(1, 4)) } return n };
/** The top of the player's tree, at most 23 knots and 8 levels. */
const sketch = (x: Val): Drawn => {
  const top: Drawn = { m: '', a: [] }; let n = 1; const q: [Val, Drawn, number][] = [[x, top, 0]];
  for (let k = 0; k < q.length; k++) { const [y, d, deep] = q[k], a = items(y); d.m = clip(a ? typeof a[0] === 'string' ? a[0] : '?' : typeof y === 'string' ? y : typeof y === 'number' ? String(y) : '?', 6); const kids = a ? a.slice(1, 3) : []; if (!kids.length) continue; if (n + kids.length > 23 || deep > 7) { d.m += ' …'; continue } for (const z of kids) { const c: Drawn = { m: '', a: [] }; d.a.push(c); q.push([z, c, deep + 1]); n++ } } return top;
};
const graphOf = (d: Drawn, label: string, red: boolean): Panel => {
  const nodes: { x: number; y: number; name: string; s: 0 | 1 | 2 | 3 | 4 }[] = [], edges: { a: number; b: number }[] = []; let k = 0, low = 1;
  const go = (x: Drawn, deep: number): number => { low = Math.max(low, deep); const l = x.a.length > 1 ? go(x.a[0], deep + 1) : -1, me = nodes.push({ x: k++, y: deep, name: x.m, s: deep ? x.a.length ? 1 : 0 : red ? 3 : 4 }) - 1; if (l >= 0) edges.push({ a: me, b: l }); if (x.a.length) edges.push({ a: me, b: go(x.a[x.a.length - 1], deep + 1) }); return me }; go(d, 0);
  return { kind: 'graph', label, nodes: nodes.map(n => ({ ...n, x: k > 1 ? .03 + .94 * n.x / (k - 1) : .5, y: .06 + .88 * n.y / low })), edges };
};

// ---- does-it-fit ----
type Line = string[];
type Term = { name: string; kind: string; in: Term | null; up: Term | null; src: Term; ties: [Term, number][] };
const term = (name: string, kind = '', inner: Term | null = null): Term => { const t: Term = { name, kind, in: inner, up: null, ties: [] } as any; t.src = t; return t };
const top = (t: Term): Term => { while (t.up) t = t.up; return t };
const inWords = (t: Term, d = 0): string => { t = top(t); return t.kind === 'list' ? d > 2 ? 'a list' : 'a list of ' + inWords(t.in!, d + 1).replace(/^a (number|text|yes)/, '$1') : t.kind ? 'a ' + t.kind : 'something' };
/** Holds what is known about the names. add() says '' or why the line cannot be true together with those before it. */
class Kinds {
  of = new Map<string, Term>(); path: { name: string; line: number }[] = [];
  name(n: string) { let t = this.of.get(n); if (!t) this.of.set(n, t = term(n)); return t }
  tie(a: Term, b: Term, line: number): string {
    const x = top(a), y = top(b); if (x === y) return ''; a.ties.push([b, line]); b.ties.push([a, line]);
    if (x.kind && y.kind && x.kind !== y.kind) { this.path = this.way(x.src, y.src); return `${inWords(x)} and ${inWords(y)} would have to be the same` }
    const both = x.kind && y.kind, ix = x.in, iy = y.in; y.up = x; if (!x.kind) { x.kind = y.kind; x.in = y.in; x.src = y.src }
    if (both && ix && iy) return this.tie(ix, iy, line);
    for (let t: Term | null = x, i = 0; t && i < 50; i++) { t = t.kind === 'list' ? top(t.in!) : null; if (t === x) { this.path = this.way(x.src, x.src.in!); return 'a list would have to hold itself' } } return '';
  }
  way(a: Term, b: Term) { const from = new Map<Term, [Term, number] | null>([[a, null]]), q = [a]; for (let i = 0; i < q.length && !from.has(b); i++) for (const [t, l] of q[i].ties) if (!from.has(t)) { from.set(t, [q[i], l]); q.push(t) } const out: { name: string; line: number }[] = []; for (let t: Term | undefined = from.has(b) ? b : a; t;) { const f: [Term, number] | null | undefined = from.get(t); out.push({ name: t.name, line: f ? f[1] : -1 }); t = f?.[0] } return out }
  add([op, ...n]: Line, i: number): string {
    const t = (k: number) => this.name(n[k]), all = (k: string, ...a: number[]) => { for (const j of a) { const s = this.tie(t(j), term(k, k), i); if (s) return s } return '' }, row = (l: number, x: number) => this.tie(t(l), term(`[${n[x]}]`, 'list', t(x)), i);
    return op === 'is' ? this.tie(t(0), term(n[1], n[1]), i) : op === 'copy' ? this.tie(t(0), t(1), i) : op === 'add' ? all('number', 0, 1, 2) : op === 'join' ? all('text', 0, 1, 2) : op === 'less' ? all('number', 1, 2) || all('yes/no', 0) : op === 'if' ? all('yes/no', 0) : op === 'pack' ? row(0, 1) : op === 'first' ? row(1, 0) : '';
  }
}
const say = ([op, a, b, c]: Line) => op === 'is' ? `${a}: ${b}` : op === 'hear' ? `hear ${a}` : op === 'copy' ? `${a} = ${b}` : op === 'add' ? `${a} = ${b} + ${c}` : op === 'join' ? `${a} = ${b} ~ ${c}` : op === 'less' ? `${a} = ${b} < ${c}` : op === 'if' ? `if ${a}` : op === 'pack' ? `${a} = [${b}]` : op === 'first' ? `${a} = first of ${b}` : op;
const judgeLines = (a: Line[]) => { const K = new Kinds(); for (let i = 0; i < a.length; i++) { const why = K.add(a[i], i); if (why) return { bad: i, why, path: K.path } } return { bad: -1, why: '', path: [] as { name: string; line: number }[] } };
const STUFF = 'oar,net,cod,tar,ice,bay,pod,rum,fog,jib,ebb,hay,oil,ore,log,bag,box,bed,can,cup,cap,hat,hut,inn,ink,jar,key,map,mat,mop,pan,pie,pig,pin,pot,ram,rat,rod,saw,sea,sky,sun,tea,tin,tub,van,wax'.split(',');
type Prog = { id: number; lines: Line[]; odds: Map<number, number>; bad: number; why: string; path: { name: string; line: number }[] };
/** A program of about n lines. twist: '' for one that fits, or the kind of mistake that is hidden in it. */
const progOf = (rnd: Rnd, n: number, w: number, twist: string): Omit<Prog, 'id'> => {
  const names = shuffle(span(0, STUFF.length * 10), rnd) as number[]; let k = 0; const fresh = () => { const x = names[k++], n = Math.floor(x / STUFF.length); return STUFF[x % STUFF.length] + (n || '') };
  const by: Record<string, string[]> = { number: [], text: [], 'yes/no': [], rows: [], words: [] }, body: { l: Line; odd?: number }[] = [], put = (...l: string[]) => { body.push({ l }) }, some = (t: string) => pick(rnd, by[t]), have = (t: string) => { const x = fresh(); by[t].push(x); return x };
  for (const t of ['number', 'text', 'yes/no', 'number', 'text']) put('is', have(t), t);
  /** Lines that use a name as one kind of thing. */
  const use = (x: string, t: string): Line => t === 'number' ? rnd() < .5 ? ['add', have('number'), ...shuffle([x, some('number')], rnd)] : ['less', have('yes/no'), ...shuffle([x, some('number')], rnd)] : t === 'text' ? ['join', have('text'), ...shuffle([x, some('text')], rnd)] : ['if', x];
  let open = 0; while (body.length < n) {
    const u = rnd(), t = pick(rnd, ['number', 'number', 'text', 'text', 'yes/no']);
    if (u < .16) put('is', have(t), t); else if (u < .28) put('copy', have(t), some(t)); else if (u < .5) put(...use(some('number'), 'number')); else if (u < .64) put(...use(some('text'), 'text')); else if (u < .7 && w) put('hear', have(t));
    else if (u < .78 && w > 1) put('pack', have(rnd() < .5 ? 'rows' : 'words'), ''); else if (u < .84 && w > 1 && (by.rows.length || by.words.length)) { const rows = by.rows.length && (rnd() < .5 || !by.words.length); put('first', have(rows ? 'number' : 'text'), some(rows ? 'rows' : 'words')) }
    else if (u < .92 && open < 3 && body.length < n - 4) { body.push({ l: ['if', some('yes/no')], odd: pick(rnd, [.05, .1, .2, .6]) }); open++ } else if (open) { put(rnd() < .25 ? 'else' : 'end'); if (body[body.length - 1].l[0] === 'end') open-- }
    const last = body[body.length - 1].l; if (last[0] === 'pack' && !last[2]) last[2] = some(by.rows.includes(last[1]) ? 'number' : 'text');
  }
  while (open--) put('end');
  const T = ['number', 'text', 'yes/no'];
  const story = (kind: string, wrong: boolean): Line[] => {
    const t = pick(rnd, T.slice(0, 2)), u = wrong ? pick(rnd, T.filter(x => x !== t)) : t, [a, b, c, d, e] = [fresh(), fresh(), fresh(), fresh(), fresh()];
    return kind === 'plain' ? [['is', a, t], ['copy', b, a], use(b, u)] : kind === 'back' ? [['hear', a], ['copy', b, a], ['copy', c, b], use(c, t), use(a, u)] : kind === 'meet' ? [['hear', a], ['hear', b], ['copy', a, b], use(b, t), use(a, u)] : kind === 'late' ? [['hear', a], ['hear', b], use(a, t), use(b, u), ['copy', b, a]]
      : kind === 'row' ? [['hear', a], ['pack', c, a], ['first', b, c], use(a, t), use(b, u)] : kind === 'rows' ? [['hear', a], ['hear', b], ['pack', c, a], ['pack', d, b], ['copy', c, d], use(a, t), use(b, u)] : kind === 'deep' ? [['hear', a], ['pack', b, a], ['pack', c, b], ['first', d, c], ['first', e, d], use(e, t), use(a, u)]
        : [['hear', a], ['pack', b, a], ['copy', c, b], ['copy', a, wrong ? c : some('number')]];
  };
  const kinds = [['plain'], ['plain', 'back', 'meet', 'late'], ['back', 'meet', 'late', 'row', 'rows', 'deep']][w], acts = [...Array.from({ length: Math.max(1, Math.round(n / 28)) }, () => story(pick(rnd, kinds), false)), ...twist ? [story(twist, true)] : []];
  const at: { p: number; l: Line; i: number }[] = []; let i = 0; for (const s of acts) { const base = 5 + rnd() * (body.length - 5) * .4, ps = s.map(() => base + rnd() * (body.length - base)).sort((x, y) => x - y); s.forEach((l, j) => at.push({ p: ps[j], l, i: i++ })) }
  // A name that makes a yes/no is known before it steers anything, so the lines of a story may stand in any branch.
  const lines: Line[] = [], odds = new Map<number, number>(); at.sort((x, y) => x.p - y.p || x.i - y.i); let q = 0;
  body.forEach((x, j) => { while (q < at.length && at[q].p <= j) { const s = at[q++].l; lines.push(s); if (s[0] === 'if') { odds.set(lines.length - 1, .5); lines.push(['end']) } } if (x.odd) odds.set(lines.length, x.odd); lines.push(x.l) }); while (q < at.length) { const s = at[q++].l; lines.push(s); if (s[0] === 'if') lines.push(['end']) }
  return { lines, odds, ...judgeLines(lines) };
};
type Verdict = { p: Prog; said: number; ok: boolean; late: number };

// ---- small-steps ----
type Ex = number | string | [string, ...Ex[]];
type St = ['let', string, Ex] | ['do', Ex] | ['say', Ex] | ['if', Ex, St[], St[]] | ['while', Ex, St[]] | ['break'];
type Step = [string, (number | string)?];
const STEP: Record<string, string> = { '+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same' }, TRAY = 16, TRIP = 200, LONG = 20000, ARG = ['push', 'load', 'save', 'jump', 'jump_if_not'], BARE = ['gauge', 'add', 'sub', 'mul', 'div', 'less', 'same', 'not', 'drop', 'ring', 'say'];
/** The way a careful builder does it: one row of steps, with every hole filled in when its place is known. */
const build = (p: St[]): Step[] => {
  const out: Step[] = [], hole = (op: string) => out.push([op, -1]) - 1, here = (i: number) => { out[i][1] = out.length };
  const ex = (e: Ex) => {
    if (!Array.isArray(e)) { out.push([typeof e === 'number' ? 'push' : 'load', e]); return } const [op, a, b] = e; if (op === 'gauge') { out.push([op]); return } ex(a);
    if (op === 'and') { const no = hole('jump_if_not'); ex(b); const end = hole('jump'); here(no); out.push(['push', 0]); here(end) } else if (op === 'or') { const no = hole('jump_if_not'); out.push(['push', 1]); const end = hole('jump'); here(no); ex(b); here(end) }
    else if (op === 'not' || op === 'ring') out.push([op]); else { ex(b); out.push([STEP[op]]) }
  };
  const all = (b: St[], ends: number[]) => {
    for (const s of b) {
      if (s[0] === 'let') { ex(s[2]); out.push(['save', s[1]]) } else if (s[0] === 'say') { ex(s[1]); out.push(['say']) } else if (s[0] === 'do') { ex(s[1]); out.push(['drop']) } else if (s[0] === 'break') ends.push(hole('jump'));
      else if (s[0] === 'if') { ex(s[1]); const no = hole('jump_if_not'); all(s[2], ends); if (s[3].length) { const end = hole('jump'); here(no); all(s[3], ends); here(end) } else here(no) }
      else { const from = out.length, mine: number[] = []; ex(s[1]); const no = hole('jump_if_not'); all(s[2], mine); out.push(['jump', from]); here(no); mine.forEach(here) }
    }
  }; all(p, []); return out;
};
type Went = { ran: number; at: number; jam: string; tray: number[]; hits: number[] };
/** The water at the gauge, 0 to 60. Every look gives the next number, so the order of all looks, bells and words can be checked. */
type Water = { seed: number; n: number };
const level = (w: Water) => Math.floor(rng(w.seed + ++w.n * 7919)() * 61);
/** Runs a row of steps. log gets a number for each thing said, and a text such as 'ring 2' for each bell or 'gauge 40' for each look at the water. */
const drive = (a: Step[], names: Map<string, number>, log: (number | string)[], bells: { n: number }, water: Water): Went => {
  const t: number[] = [], hits = Array(a.length).fill(0); let i = 0, ran = 0, at = 0, jam = '';
  while (i < a.length) {
    at = i; const [op, x] = a[i++]; if (ran >= LONG) { jam = `it was still running after ${LONG.toLocaleString('en')} steps`; break } ran++; hits[at]++;
    const need = op === 'push' || op === 'load' || op === 'jump' || op === 'gauge' ? 0 : 'add sub mul div less same'.includes(op) ? 2 : 1; if (t.length < need) { jam = `it needs ${need} number${need > 1 ? 's' : ''} on the tray, but there ${t.length === 1 ? 'is only 1' : `are ${t.length}`}`; break }
    const b = need ? t.pop()! : 0; let v: number | null = null;
    if (op === 'push') v = x as number; else if (op === 'gauge') log.push(`gauge ${v = level(water)}`); else if (op === 'load') { const q = names.get(x as string); if (q === undefined) { jam = `nothing has been saved under '${x}' yet`; break } v = q } else if (op === 'save') names.set(x as string, b); else if (op === 'jump') i = x as number; else if (op === 'jump_if_not') { if (!b) i = x as number }
    else if (op === 'say') log.push(b); else if (op === 'ring') { if (b < 0) { jam = `a bell cannot ring ${b} times`; break } bells.n += b; log.push('ring ' + b); v = bells.n } else if (op === 'not') v = +!b; else if (op !== 'drop') { const c = t.pop()!; if (op === 'div' && !b) { t.push(c, b); jam = 'it cannot divide by 0'; break } v = op === 'add' ? c + b : op === 'sub' ? c - b : op === 'mul' ? c * b : op === 'div' ? Math.floor(c / b) : op === 'less' ? +(c < b) : +(c === b) }
    if (v !== null) { if (!Number.isSafeInteger(v)) { jam = 'the number is too large for the tray'; break } if (t.length >= TRAY) { jam = `the tray is full. All ${TRAY} places hold numbers that nobody has used`; break } t.push(v) }
  } return { ran, at, jam, tray: t, hits };
};
const exOf = (e: Ex): Val => Array.isArray(e) ? tup(e[0], ...e.slice(1).map(x => exOf(x as Ex))) : e;
const blockOf = (b: St[]): Val => new List(b.map(s => s[0] === 'let' ? tup('let', s[1], exOf(s[2])) : s[0] === 'if' ? tup('if', exOf(s[1]), blockOf(s[2]), blockOf(s[3])) : s[0] === 'while' ? tup('while', exOf(s[1]), blockOf(s[2])) : s[0] === 'break' ? tup('break') : tup(s[0], exOf(s[1]))));
/** Small jobs of a harbour. n is how often the loops go round. */
const jobOf = (rnd: Rnd, w: number, n: number): St[] => {
  const ns = shuffle('i,total,crates,tide,left,row,load,gate,ships,ropes,depth,box,wind,fish,barrels,step'.split(','), rnd) as string[]; let k = 0; const f = () => ns[k++ % ns.length] + (k > ns.length ? Math.floor(k / ns.length) : ''), num = (a: number, b: number) => between(rnd, a, b), up = (x: string, d: Ex = 1): St => ['let', x, ['+', x, d]], G: Ex = ['gauge'], low = (): Ex => ['<', G, num(20, 40)];
  const flat = (): St[] => { const [a, b, c] = [f(), f(), f()]; return [['let', a, G], ['let', b, ['-', ['*', a, num(2, 9)], num(1, 30)]], ['let', c, ['//', ['+', a, b], num(2, 7)]], ['say', ['-', c, ['*', b, 2]]]] };
  const fork = (): St[] => { const [a, b] = [f(), f()], x = num(1, 20), y = num(1, 20); return [['let', a, x], ['let', b, y], ['if', ['<', a, b], [['if', ['<', ['+', a, num(1, 9)], b], [['say', ['-', b, a]]], [['do', ['ring', a]]]]], [['if', ['==', a, b], [], [['say', ['-', a, b]]]], ['do', ['ring', 1]]]]] };
  const count = (n: number): St[] => { const [i, s] = [f(), f()]; return [['let', i, 0], ['let', s, 0], ['while', ['<', i, n], [up(i), ['let', s, ['+', s, ['*', i, num(2, 9)]]]]], ['say', s]] };
  if (!w) return [...flat(), ...rnd() < .5 ? fork() : [], ...rnd() < .7 ? count(num(2, 4)) : []];
  const bells = (): St[] => { const [i, s] = [f(), f()], q = num(2, 4); return [['let', i, 0], ['let', s, 0], ['while', ['<', i, n], [up(i), ['if', ['==', ['-', i, ['*', ['//', i, q], q]], 0], [up(s, i)], [['if', low(), [up(s, G)], [['do', ['ring', 1]]]]]]]], ['say', s]] };
  const primes = (): St[] => { const [p, d, ok, c] = [f(), f(), f(), f()]; return [['let', p, 2], ['let', c, 0], ['while', ['<', p, Math.max(12, Math.round(n * .6))], [['let', d, 2], ['let', ok, 1], ['while', ['<', ['*', d, d], ['+', p, 1]], [['if', ['==', ['*', ['//', p, d], d], p], [['let', ok, 0], ['break']], []], up(d)]], ['if', ok, [up(c), ['do', ['ring', 1]]], []], up(p, ['+', 1, low()])]], ['say', c]] };
  const share = (): St[] => { const [i, m, t, c] = [f(), f(), f(), f()], top = num(3, 6), least = num(4, 9); return [['let', i, 0], ['let', m, top], ['let', c, 0], ['while', ['<', i, n], [up(i), ['let', t, G], ['if', ['and', ['not', ['==', m, 0]], ['<', least, ['//', t, m]]], [up(c, m)], [['do', ['ring', 1]]]], ['let', m, ['-', m, 1]], ['if', ['<', m, 0], [['let', m, top]], []]]], ['say', c]] };
  const either = (): St[] => { const [i, m, c] = [f(), f(), f()], top = num(3, 6); return [['let', i, n], ['let', m, 0], ['let', c, 0], ['while', ['not', ['==', i, 0]], [['let', i, ['-', i, 1]], ['if', ['or', ['==', m, 0], ['<', ['//', ['+', G, 30], m], num(16, 28)]], [up(c), ['let', m, top]], [up(c, 10), ['let', m, ['-', m, 1]]]]]], ['say', c]] };
  const gcd = (): St[] => { const [j, a, b, t] = [f(), f(), f(), f()]; return [['let', j, 1], ['while', ['<', j, Math.max(4, n >> 3)], [['let', a, ['+', ['*', j, 170], G]], ['let', b, ['*', j, num(6, 15)]], ['while', ['not', ['==', b, 0]], [['let', t, b], ['let', b, ['-', a, ['*', ['//', a, b], b]]], ['let', a, t]]], ['say', a], ['if', low(), [['do', ['ring', 1]]], []], up(j)]]] };
  const until = (): St[] => { const [i, s, x] = [f(), f(), f()], x0 = num(1, 9); return [['let', i, 0], ['let', s, 0], ['let', x, x0], ['while', 1, [up(i), up(s, ['*', i, x]), ['if', ['<', i, n], [['if', ['<', 9, x], [['let', x, x0]], [['if', low(), [up(x)], []]]]], [['if', ['<', 0, s], [['break']], []], ['say', 0]]]]], ['say', s], ['do', ['ring', i]]] };
  const pool = [bells, primes, share, either, gcd, until], jobs = shuffle(pool.slice(), rnd).slice(0, w === 1 ? 1 : 2) as (() => St[])[]; if (w === 1 && rnd() < .3) return [...flat(), ...fork()];
  const a = jobs.flatMap(j => j()); return rnd() < .5 ? [...flat(), ['if', ['<', num(1, 5), num(6, 9)], a, [['say', 0]]]] : [...fork(), ...a];
};
type Work = { id: number; p: St[]; plain: number; want: (number | string)[]; log: (number | string)[]; names: Map<string, number>; bells: { n: number }; water: Water; trips: number; ran: number; last: Went | null; steps: Step[]; why: string; miss: number };

export const langA: Night[] = [
  {
    id: 'into-words', place: 'office', storm: .2, words: ['Cut right', 'Wrong or late', 'Still to cut'],
    title: 'Into words', job: 'Cut long notes into pieces a machine can use', need: [1, .95, .95], sizes: ['8 short notes', '30 notes', '24 long notes'], par: 86613,
    brief: ['The translators\' house stands at the end of the quay in Lowmere. Yara Quist opens the door before you knock. "Good evening," she says. "I only mean that it is evening. Whether it is good, we will see." Yara means exactly what she says.',
      'The cranes, bells and gates of Lowmere follow notes in a small language that was made in this house. But a note is only a long row of characters. Before anything else, it must be cut into pieces: numbers, names, words, marks and texts.',
      'Read from the left. Skip blanks, and skip remarks, which go from # to the end of the line. At any other place, take the longest piece that fits. A number is digits, and it may have one point with digits after it. A name begins with a letter and goes on with letters, digits or _. A name that is in WORDS is a word. A mark is one of MARKS. A text goes from " to the next " on the same line. If nothing fits, that one character is a bad piece, and you go on behind it.',
      'Every piece also needs its line and its place in the line, both counted from 1. Yara walks to the writer and puts her finger on it. New notes keep coming, and tonight some are very long.'],
    calls: [
      ['is_open()', 'free', 'True while notes are still coming or waiting'], ['wait()', '1 tick', 'Sleep until the tray has a note'], ['take()', '2 ticks', 'Pick up the oldest note. It has .text, one long text with \'\\n\' between the lines, and .due, the tick by which it must be done'],
      ['hand_in(note, pieces)', '10 ticks', 'Give the list of pieces to Yara. Each piece is a tuple (kind, text, line, place), such as (\'name\', \'crane\', 1, 5)'],
      ['WORDS', 'free', 'The set of names that are words: do, if, or, let ...'], ['MARKS', 'free', 'The set of all marks. Some have one character, some have two or three'],
      ['kinds', 'part of a piece', '\'number\', \'name\', \'word\', \'mark\', \'text\' or \'bad\'. A text piece keeps its two "'],
    ],
    start: `# Cuts every line at its blanks.
def kind_of(piece):
    if piece in WORDS:
        return 'word'
    if piece in MARKS:
        return 'mark'
    if piece[0] == '"':
        return 'text'
    if piece[0].isdigit():
        return 'number'
    return 'name'

def cut(text):
    pieces = []
    for number, line in enumerate(text.split('\\n'), 1):
        line = line.split('#')[0]
        for piece in line.split():
            pieces.append((kind_of(piece), piece, number, line.index(piece) + 1))
    return pieces

while is_open():
    wait()
    note = take()
    hand_in(note, cut(note.text))
`,
    setup(r, w) {
      const n = [8, 30, 24][w], len = [4, 10, 80][w], per = [45, 18, 18][w], P: Note[] = []; let t = 0; // in the second wave every third writer is still a tidy one
      for (let i = 0; i < n; i++) { const lines = Array.from({ length: Math.round(len * (.8 + r.rnd() * .4)) }, () => lineOf(r.rnd, w === 1 && i % 3 === 0 ? 0 : w)), text = lines.join('\n'), each = Math.round(text.length * per + 100); const T = cutUp(text), on = lines.map(() => 0); for (const p of T) on[p.line - 1]++; P.push({ id: i + 1, text, lines, P: T, star: T.findIndex(p => on[p.line - 1] > 6) }); r.letter(t, t + each * 2.5, i % 40, { text }, 'note'); t += each }
      r.world = { P, bars: [] as Bar[], shown: null, wrong: false, per, marks: shuffle(MARKS.slice(), r.rnd) }; r.dawn = Math.round(t * 1.6 + 3000);
    },
    consts: r => { const set = (a: string[]) => { const s = new PSet(); for (const x of a) s.m.set(x, x); return s }; return { WORDS: set(WORDS), MARKS: set(r.world.marks) } },
    api: r => ({
      hand_in: (vm, [h, x]) => {
        const l = r.held(h, 'hand_in'), w = r.world, n: Note = w.P[(l.h.at.id as number) - 1], a = items(x); if (!a) raise('TypeError', `hand_in() needs the note and a list of pieces, not ${typeName(x ?? null)}`);
        const mine = a!.map((p, i) => { const q = items(p); if (!q || q.length !== 4) raise('TypeError', `piece ${i} is ${vm.repr(p).slice(0, 40)}. Each piece must be a tuple of four: (kind, text, line, place)`); return { kind: typeof q![0] === 'string' ? q![0] as string : vm.repr(q![0]).slice(0, 20), s: typeof q![1] === 'string' ? q![1] as string : vm.repr(q![1]).slice(0, 40), line: q![2] as number, at: q![3] as number } });
        r.spend(10); const used = spent(r), T = n.P; let i = 0; while (i < T.length && i < mine.length && mine[i].kind === T[i].kind && mine[i].s === T[i].s && mine[i].line === T[i].line && mine[i].at === T[i].at) i++;
        const p = T[i], m = mine[i], full = (q: Piece) => `the ${q.kind} ${clip(q.s, 24)}`, where = p ? `line ${p.line}, place ${p.at}` : '';
        const why = i === T.length && i === mine.length ? '' : `note ${n.id}${where && ', ' + where}: ` + (!p ? `the note is over, but you still have ${full(m)}` : !m ? `${full(p)} is missing. Your list ends too early` : m.s === p.s && m.kind === p.kind ? `${full(p)} stands here, but you wrote line ${vm.repr(m.line).slice(0, 12)}, place ${vm.repr(m.at).slice(0, 12)}` : `you have ${full(m)}, but the longest piece that fits is ${full(p)}`);
        const late = r.vm.now - l.due; settle(r, l, why); keep(w.bars, { v: used / Math.max(1, n.text.length), bad: !!why || late > 0 }, 30); show(r, { n, mine, i: why ? i : -1, late } as Cut, !!why || late > 0); return null;
      },
    }),
    view: r => {
      const w = r.world, c: Cut | null = w.shown; if (!c) return [{ kind: 'cells', label: 'No note has been cut yet', v: [null] }];
      const T = c.n.P, i = c.i < 0 ? c.n.star : Math.min(c.i, T.length - 1), p = T[Math.max(0, i)], line = c.n.lines[(p?.line ?? 1) - 1] ?? '', from = Math.max(0, Math.min((p?.at ?? 1) - 9, line.length - 40)), text = line.slice(from, from + 40), m = c.i < 0 ? null : c.mine[c.i], here = (q: { at: number; s: string } | null | undefined) => q && typeof q.at === 'number' ? span(q.at - 1 - from, q.at - 1 - from + q.s.length).filter(k => k >= 0 && k < text.length) : [];
      const row = c.i < 0 ? T.filter(q => q.line === p?.line) : [], a = Math.max(0, Math.min(c.i - 3, c.mine.length - 7)), last = w.bars[w.bars.length - 1];
      return [
        { kind: 'cells', label: c.i < 0 ? `Note ${c.n.id}, line ${p?.line ?? 1}, is cut right${c.late > 0 ? `, but it came ${c.late} ticks late` : ''}. Every second piece is lit` : `Note ${c.n.id}, line ${p?.line}. Lit: the longest piece that fits. Red: what you cut here`, v: [...text].map(x => x === ' ' ? null : x), mark: c.i < 0 ? row.flatMap((q, k) => k % 2 ? [] : here(q)) : here(p), bad: m && m.line === p?.line && (m.s !== p.s || m.at !== p.at) ? here(m) : [] },
        // Two panels at a time, so that the characters stay large enough to read.
        c.i < 0 ? effort(`Ticks you spent on each character, note by note. ${last ? `Now ${Math.round(last.v)}. ` : ''}The line is what you have time for`, w.bars, w.per)
          : { kind: 'cells', label: c.i < c.mine.length ? `Your pieces around the first mistake. It should be ${p ? `${p.kind} ${clip(p.s, 14)}` : 'the end'}` : 'Your last pieces. After them, some are missing', v: c.mine.slice(a, a + 7).map(q => `${q.kind} ${clip(q.s, 10)}`), bad: [c.i - a].filter(k => k < Math.min(7, c.mine.length - a)) },
      ];
    },
    hints: [
      'Look at the first red piece on the board. Did the writer forget a blank, or did your program need one? And if every piece is right but the notes come late, look at the bars. Why would one character cost more in a long note than in a short one?',
      'You stand at one place in the text. The next piece could be the word do or the name dock, the mark < or the mark <-. Which one do you take, and how do you know that you have seen enough? What if there is a mark ... but no mark .. ?',
      'Keep one number: the place where you are. Look at the character there. It tells you which kind of piece can begin. Read on as far as that kind goes, and only then ask whether the name is a word. For marks, try three characters first, then two, then one. Never copy the rest of the text, and never count the lines again from the top.',
      '# One line at a time. i is the place in the line.\ni = 0\nwhile i < len(line):\n    c = line[i]\n    end = i + 1\n    if c.isalpha():\n        while end < len(line) and ... :\n            end += 1\n        kind = \'word\' if line[i:end] in WORDS else \'name\'\n    elif c == \'"\':\n        # is there another one on this line?\n    ...\n    else:\n        for size in (3, 2, 1):\n            if line[i:i + size] in MARKS: ...\n    # keep (kind, line[i:end], number, i + 1)\n    i = end',
    ],
    card: { name: 'A tokeniser, also called a lexer: longest match', plain: 'Walk through the text once. At each place take the longest piece that fits, and write down where it stood.', work: 'Every compiler, SQL database, JSON parser and code editor begins like this. The rule is called maximal munch, and it is a rule, not a guess at what the writer meant: x<-5 is read as x <- 5 here, as it is in the language R, where <- puts a value into x. For years C++ read the end of vector<vector<int>> as the mark >>, and people had to write a blank. The case of ... without .. is why a tokeniser must remember the last place where it could have stopped. Tools such as flex build all this from a list of patterns. Real ones also know \\" inside a text, and Python\'s turns the blanks at the start of a line into pieces of their own.', practise: 'LeetCode 65 (Valid Number) and 722 (Remove Comments). Then run "python -m tokenize yourfile.py" and look at line and place in every row.', say: 'Why does a compiler cut the text into tokens before it looks at the grammar? And why must the word if not win against the name iffy?', twist: 'In Python, f"{a + b}" is a text with code inside it, and that code can hold another text. Can your loop still do it? What must it remember?' },
    found: ['One note was cut into 412 pieces, all of them right. It asks for a sandwich.', '"Why does every piece carry its place?" you ask. "Because \'there is a mistake\' is not a message," says Yara. "It is a mood."'],
  },
  {
    id: 'what-binds', place: 'yard', storm: .3, words: ['Read right', 'Wrong or late', 'Still to read'],
    title: 'What binds', job: 'Find out what belongs together in a long order', need: [1, .95, .95], sizes: ['8 short orders', '40 orders, most with a table of their own', '30 long orders'], par: 46943,
    brief: ['"Salt and rope times three," says Yara. "How many ropes? How much salt? A sentence with two meanings is an accident that has not happened yet."',
      'The crews of Lowmere come from many coasts, and each crew has its own table that says what binds. order.binds gives every mark a number and a side. The mark with the higher number holds its neighbours more tightly. Where marks have the same number, they join from their side: with \'left\', a - b - c means (a - b) - c, and with \'right\' it means a - (b - c). Round brackets go before everything.',
      'Some marks can also stand in front of one thing, as in - a. order.front has their numbers. Such a mark takes everything behind it that is held by higher numbers than its own. The same mark can be in both tables.',
      'Turn each order into a tree: a name or number is itself, a - b is (\'-\', \'a\', \'b\'), and - a is (\'-\', \'a\'). Some orders have no meaning, because a piece is missing or too much. Refuse those, and point at the first piece that cannot stand where it stands.'],
    calls: [
      ['is_open()', 'free', 'True while orders are still coming or waiting'], ['wait()', '1 tick', 'Sleep until the tray has an order'], ['take()', '2 ticks', 'Pick up the oldest order. It has .pieces, a list of texts, .binds, .front and .due'],
      ['hand_in(order, tree)', '10 ticks', 'Give the tree to the crane. (\'+\', \'salt\', (\'*\', \'rope\', \'3\')) means that rope * 3 is done first'],
      ['refuse(order, place)', '10 ticks', 'This order has no meaning. place is the first piece that cannot stand there, counted from 0. If the order just ends too early, place is len(order.pieces)'],
      ['order.binds', 'part of an order', 'A dict for marks between two things: order.binds[\'+\'] is a tuple such as (4, \'left\')'], ['order.front', 'part of an order', 'A dict for marks in front of one thing: order.front[\'-\'] is a number such as 7. No number is in both dicts'],
    ],
    start: `# Joins the pieces one after the other, from the left.
def read(pieces):
    tree = pieces[0]
    for i in range(1, len(pieces) - 1, 2):
        tree = (pieces[i], tree, pieces[i + 1])
    return tree

while is_open():
    wait()
    order = take()
    hand_in(order, read(order.pieces))
`,
    setup(r, w) {
      const n = [8, 40, 30][w], O: Order[] = []; let t = 0;
      for (let i = 0; i < n; i++) { const easy = !w || w === 1 && i % 3 === 0, T = tableOf(r.rnd, easy ? 0 : w), len = w && !easy ? between(r.rnd, ...([[0, 0], [12, 45], [280, 480]][w] as [number, number])) : between(r.rnd, 1, w ? 9 : 4) * 2 + 1; let row = rowOf(r.rnd, easy ? 0 : w, len, T); if (!easy && i % 5 === 3) row = spoil(r.rnd, row, T); const each = row.length * 26 + 120; O.push({ id: i + 1, t: row, T, ...treeOf(row, T) }); r.letter(t, t + each * 2.5, i % 40, { pieces: new List(row), binds: dict(new Map([...T.binds].map(([k, v]) => [k, tup(...v)]))), front: dict(T.front) }, 'order'); t += each }
      r.world = { O, bars: [] as Bar[], shown: null, wrong: false }; r.dawn = Math.round(t * 1.6 + 3000);
    },
    api: r => {
      const done = (l: Letter, o: Order, why: string, x: Partial<Read>) => { const used = spent(r), late = r.vm.now - l.due; settle(r, l, why); keep(r.world.bars, { v: used / o.t.length, bad: !!why || late > 0 }, 40); show(r, { o, why, bad: !!why, draw: null, mine: -1, right: -1, lo: 0, hi: o.t.length - 1, late, ...x } as Read, !!why || late > 0); return null };
      const near = (o: Order, i: number) => ({ right: i, lo: i, hi: i });
      return {
        hand_in: (vm, [h, x]) => {
          const l = r.held(h, 'hand_in'), o: Order = r.world.O[(l.h.at.id as number) - 1]; if (!items(x) && typeof x !== 'string' && typeof x !== 'number') raise('TypeError', `hand_in() needs the order and a tree: a text, or a tuple such as ('+', 'a', 'b'). It got ${typeName(x ?? null)}`); r.spend(10);
          if (!o.tree) return done(l, o, `order ${o.id} has no meaning: ${o.bad < o.t.length ? `piece ${o.bad}, ${o.t[o.bad]}, cannot stand there` : 'it ends too early'}. You gave it a tree`, near(o, o.bad));
          // The first knot, from the top, that is not what it should be.
          let at: Knot | null = null, got: Val = null; const q: [Knot, Val][] = [[o.tree, x]];
          while (q.length && !at) { const [k, y] = q.pop()!, a = items(y); if (k.a.length ? !a || a.length !== k.a.length + 1 || a[0] !== k.m : typeof y === 'number' ? String(y) !== k.m : y !== k.m) { at = k; got = y } else for (let i = k.a.length; i--;) q.push([k.a[i], a![i + 1]]) }
          if (!at) return done(l, o, '', { draw: sketch(x), right: o.tree.i });
          const a = items(got), solid = span(at.lo, at.hi + 1).filter(i => o.t[i] !== '(' && o.t[i] !== ')'), skip = a && a.length === 3 ? sizeOf(a[1]) : 0; let mine = a ? solid[skip] ?? -1 : -1; if (mine < 0 || o.t[mine] !== a![0]) mine = -1;
          const A = o.T.binds.get(at.m), B = mine >= 0 ? o.T.binds.get(o.t[mine]) : undefined, head = a ? vm.repr(a[0]).slice(0, 16) : vm.repr(got).slice(0, 16);
          const why = `order ${o.id}, pieces ${at.lo} to ${at.hi}: ` + (!at.a.length ? `here stands only ${at.m}, but your tree has ${head}` : mine === at.i ? `${at.m} stands in front of one thing here, so it holds one tree` : mine >= 0 ? `you joined at ${o.t[mine]} (piece ${mine}) last. ` + (at.a.length < 2 ? `But ${at.m} in front holds all of this` : o.T.front.has(o.t[mine]) && a!.length === 2 ? `But ${at.m} (piece ${at.i}) binds less than that` : A && B && A[0] === B[0] ? `${at.m} binds just as much, but they join from the ${A[1]}, so piece ${at.i} comes last` : `But ${at.m} (piece ${at.i}) binds less, so it must come last`) : `your tree has ${head} at the top, but ${at.m} (piece ${at.i}) must be there`);
          return done(l, o, why, { draw: sketch(got), mine, right: at.i, lo: at.lo, hi: at.hi, front: at.a.length === 1, mineFront: a?.length === 2 });
        },
        refuse: (_v, [h, x]) => {
          const l = r.held(h, 'refuse'), o: Order = r.world.O[(l.h.at.id as number) - 1], p = int(x, 'the place', 0, 1e9); r.spend(10);
          return done(l, o, o.tree ? `order ${o.id} has a meaning, but you refused it at piece ${p}` : p === o.bad ? '' : `order ${o.id}: you pointed at ${p < o.t.length ? `piece ${p}, ${o.t[p]}` : 'the end'}, but the first piece that cannot stand is ${o.bad < o.t.length ? `piece ${o.bad}, ${o.t[o.bad]}` : 'the missing one at the end'}`, { right: o.bad, mine: p === o.bad ? -1 : p, lo: o.tree ? p : Math.min(p, o.bad), hi: o.tree ? p : Math.max(p, o.bad) });
        },
      };
    },
    view: r => {
      const w = r.world, c: Read | null = w.shown; if (!c) return [{ kind: 'cells', label: 'No order has been read yet', v: [null] }];
      const t = c.o.t, lo = c.mine >= 0 && c.right >= 0 ? Math.min(c.mine, c.right) : Math.max(0, c.right), hi = Math.max(c.mine, c.right, 0), a = Math.max(0, Math.min(((lo + hi) >> 1) - 9, t.length - 18));
      // Two marks that stand far apart: a few pieces around each of them.
      const at = hi - lo > 14 ? [...span(Math.max(0, lo - 4), lo + 5), -1, ...span(hi - 4, Math.min(t.length, hi + 5))] : span(a, Math.min(t.length, a + 18)), row = [...at.map(i => i < 0 ? '…' : t[i]), ...at[at.length - 1] === t.length - 1 && !c.o.tree ? ['end'] : []], on = (i: number) => i < 0 ? [] : i >= t.length ? row[row.length - 1] === 'end' ? [row.length - 1] : [] : at.flatMap((x, k) => x === i ? [k] : []), last: Bar = w.bars[w.bars.length - 1], num = (i: number, front?: boolean) => { const m = t[i], b = c.o.T.binds.get(m), f = c.o.T.front.get(m); return front && f !== undefined ? `${m} (${f}, in front)` : b ? `${m} (${b[0]}, ${b[1]})` : m };
      const label = c.draw ? c.bad ? `Order ${c.o.id}. Lit: ${num(c.right, c.front)} ${t[c.right] && (c.front || c.o.T.binds.has(t[c.right])) ? 'is joined last' : 'stands here'}. ${c.mine >= 0 ? `Red: ${num(c.mine, c.mineFront)}, your last` : 'You have something else'}` : `Order ${c.o.id} is right${c.late > 0 ? `, but ${c.late} ticks late` : ''}. Lit: the mark that is joined last` : c.o.tree ? `Order ${c.o.id} has a meaning, but you refused it here` : `Order ${c.o.id} has no meaning. Lit: the first piece that cannot stand${c.mine >= 0 ? '. Red: yours' : c.bad ? '. You gave a tree' : c.late > 0 ? `. ${c.late} ticks late` : ''}`;
      return [
        { kind: 'cells', label, v: row, mark: c.o.tree || c.right >= 0 ? on(c.right) : [], bad: c.mine >= 0 ? on(c.mine) : [] },
        c.draw && c.late <= 0 || c.draw && c.bad ? graphOf(c.draw, c.bad ? 'Your tree from there on. The red knot is the first wrong one' : 'Your tree, from the top. What stands low is done first', c.bad) :
          effort(`Ticks you spent on each piece, order by order. Now ${Math.round(last.v)}. The line is what you have time for`, w.bars, 26),
      ];
    },
    hints: [
      'On the first evening all marks bind the same. Then the tables come. Compare the lit mark on the board with the red one. Which of them has the lower number, and which one did you join last?',
      'After a + b you see a new mark. Either b belongs to the + on its left, or to the new mark on its right. Which two numbers decide that? And what if they are equal?',
      'Write read(least): read one thing, then go on joining as long as the next mark has the number least or more. For the right side of a mark, call read again. What must its least be, so that a weaker mark on the right is left for whoever called you? The answer is a little different for \'left\' and for \'right\'. A mark in front, and a bracket, are both only ways to read "one thing".',
      '# place = where you are in the pieces\ndef one():\n    # a name: take it\n    # \'(\' : skip it, tree = read(0), then \')\' must stand here\n    # a mark from front: (mark, read(front[mark]))\n    # anything else cannot stand here: raise an error with place\n\ndef read(least):\n    left = one()\n    while the next piece is a mark with number >= least:\n        number, side = binds[mark]\n        right = read( ... )\n        left = (mark, left, right)\n    return left\n# And when read(0) comes back, is anything left over?',
    ],
    card: { name: 'Precedence climbing, also called a Pratt parser, and the syntax tree', plain: 'One small function with one number, the weakest mark that it may still take, reads any table of marks correctly.', work: 'The parsers of Clang, Go, Rust and V8 read expressions in this way, or in a very close one. Older books write one function for each level instead, which is correct but long, and it must be rewritten when the table changes. The first wrong piece comes for free: such a parser stops exactly where no order in the world could go on, so the error message points at the right place. In Python, - 2 ** 2 is -4, because ** binds more tightly than the minus in front of it. In a spreadsheet the same thing is often 4.', practise: 'LeetCode 224, 227 and 772 (Basic Calculator, all three). Then run python -c "import ast; print(ast.dump(ast.parse(\'-a ** 2 + b\'), indent=1))".', say: 'How does one loop with a number replace a whole ladder of grammar rules? Why does \'left\' need least + 1?', twist: 'In Rust, a < b < c is an error on purpose: comparisons have no side at all. How would you add that to your loop? Python does something else again: it means a < b and b < c.' },
    found: ['Two crews wanted the same thing and had written it in two ways. Now they have two trees, and the trees are equal. They shake hands.', 'Over the door hangs a wooden sign from the first year of the house: "Say it twice. If it was different, you had not said it."'],
  },
  {
    id: 'does-it-fit', place: 'yard', storm: .4, words: ['Judged right', 'Wrong or late', 'Still to judge'], bad: r => r.late + r.lost,
    title: 'Does it fit', job: 'Find the mistake in a program before anybody runs it', need: [1, .95, .9], sizes: ['8 short programs', '32 programs', '36 long programs'], par: 72017,
    brief: ['Last week a crane tried to add a name to a weight. It stopped with nine tonnes of coal over the fish market, at three in the morning. "The mistake was in the program since May," says Yara. "The crane found it. I prefer to be first."',
      'A program is a list of lines, and each line is a small tuple. Each line demands that things are of a certain kind: a number, a text, a yes/no, or a list. In Lowmere a name holds one kind of thing all night, also in branches that are hardly ever used. Most lines tell you nothing directly. A value that comes in by radio has a kind, but nobody says which. Only its later use tells you.',
      'Find the first line whose demand cannot be true together with all the lines before it, and stop the program there. If every line fits, allow it. All things in one list are of the same kind. No list can hold itself.',
      'You may also rehearse a program. A rehearsal walks through it once, with the weather of the moment, and stops where the crane would stop.'],
    calls: [
      ['is_open()', 'free', 'True while programs are still coming or waiting'], ['wait()', '1 tick', 'Sleep until the tray has a program'], ['take()', '2 ticks', 'Pick up the oldest program. It has .lines, a list of tuples, and .due'],
      ['allow(program)', '10 ticks', 'Every line fits. The crane may run it'], ['stop(program, line)', '10 ticks', 'This is the first line that does not fit, counted from 0'],
      ['rehearse(program)', '4 ticks for each line it walks', 'Run it once. Returns the line where it broke, or None. It goes only into the branches that the weather opens'],
      ['(\'is\', a, kind)', 'part of a program', 'a is a \'number\', a \'text\' or a \'yes/no\''], ['(\'hear\', a)', 'part of a program', 'a comes in by radio. Nobody says its kind'], ['(\'copy\', a, b)', 'part of a program', 'a = b. They are of the same kind'],
      ['(\'add\', a, b, c)', 'part of a program', 'a = b + c. All three are numbers'], ['(\'join\', a, b, c)', 'part of a program', 'a = b ~ c. All three are texts'], ['(\'less\', a, b, c)', 'part of a program', 'a = b < c. b and c are numbers, a is a yes/no'],
      ['(\'if\', a), (\'else\',), (\'end\',)', 'part of a program', 'a is a yes/no'], ['(\'pack\', a, b)', 'part of a program', 'a = [b]. a is a list of things like b'], ['(\'first\', a, b)', 'part of a program', 'a is the first thing in the list b'],
    ],
    start: `# Reads from the top and remembers the kind of every name it knows.
def first_mistake(lines):
    kind = {}
    for number, line in enumerate(lines):
        what, *names = line
        want = {}
        if what == 'is':
            want[names[0]] = names[1]
        elif what == 'add':
            want = {name: 'number' for name in names}
        elif what == 'join':
            want = {name: 'text' for name in names}
        elif what == 'less':
            want = {names[0]: 'yes/no', names[1]: 'number', names[2]: 'number'}
        elif what == 'if':
            want[names[0]] = 'yes/no'
        elif what == 'copy' and names[1] in kind:
            want[names[0]] = kind[names[1]]
        for name in want:
            if kind.get(name, want[name]) != want[name]:
                return number
            kind[name] = want[name]
    return None

while is_open():
    wait()
    program = take()
    line = first_mistake(program.lines)
    if line is None:
        allow(program)
    else:
        stop(program, line)
`,
    setup(r, w) {
      const n = [8, 32, 36][w], len = [14, 60, 230][w], per = [160, 90, 60][w], P: Prog[] = []; let t = 0;
      const kinds = [['plain'], ['back', 'meet', 'late', 'back', 'plain'], ['back', 'meet', 'late', 'row', 'rows', 'deep']][w], twists = shuffle(Array.from({ length: n }, (_, i) => i < Math.round(n * .6) ? w === 2 && i < 3 ? 'self' : kinds[i % kinds.length] : ''), r.rnd) as string[];
      for (let i = 0; i < n; i++) { const p = { id: i + 1, ...progOf(r.rnd, Math.round(len * (.8 + r.rnd() * .4)), w, twists[i]) }, each = p.lines.length * per + 100; P.push(p); r.letter(t, t + each * 2.5, i % 40, { lines: new List(p.lines.map(l => tup(...l))) }, 'program'); t += each }
      r.world = { P, bars: [] as Bar[], shown: null, wrong: false, per }; r.dawn = Math.round(t * 1.6 + 3000);
    },
    api: r => {
      const judge = (l: Letter, said: number) => {
        const p: Prog = r.world.P[(l.h.at.id as number) - 1]; r.spend(10); const used = spent(r), line = (i: number) => `line ${i}, ${say(p.lines[i])}`;
        const why = said === p.bad ? '' : p.bad < 0 ? `you stopped program ${p.id} at ${line(said)}, but every line of it fits` : said < 0 ? `you allowed program ${p.id}. At ${line(p.bad)}, ${p.why}, and the crane broke down` : `program ${p.id}: you pointed at ${line(said)}, but the first mistake is ${line(p.bad)}`;
        const late = r.vm.now - l.due; if (why && said < 0) r.emit('crash'); settle(r, l, why); keep(r.world.bars, { v: used / p.lines.length, bad: !!why || late > 0 }, 40); if (why || p.bad >= 0) show(r, { p, said, ok: !why, late } as Verdict, !!why || late > 0); return null;
      };
      return {
        allow: (_v, [h]) => judge(r.held(h, 'allow'), -1),
        stop: (_v, [h, x]) => { const l = r.held(h, 'stop'), n = r.world.P[(l.h.at.id as number) - 1].lines.length; return judge(l, int(x, 'the line', 0, n - 1)) },
        rehearse: (_v, [h]) => {
          const l = r.held(h, 'rehearse'), p: Prog = r.world.P[(l.h.at.id as number) - 1], K = new Kinds(), a = p.lines; let walked = 0, at: number | null = null;
          for (let i = 0; i < a.length; i++) { walked++; const op = a[i][0]; if (op !== 'else' && K.add(a[i], i)) { at = i; break } if (op === 'if' && r.rnd() > (p.odds.get(i) ?? .5) || op === 'else') { const other = op === 'if'; for (let d = 1; ++i < a.length;) { if (a[i][0] === 'if') d++; else if (a[i][0] === 'end') d--; if (!d || d === 1 && other && a[i][0] === 'else') break } } }
          r.spend(4 * walked); return at;
        },
      };
    },
    view: r => {
      const w = r.world, c: Verdict | null = w.shown, last: Bar | undefined = w.bars[w.bars.length - 1], bars = effort(`Ticks you spent on each line, program by program. ${last ? `Now ${Math.round(last.v)}. ` : ''}The line is what you have time for`, w.bars, w.per); if (!c) return [{ kind: 'cells', label: 'No mistake has been met yet', v: [null] }, bars];
      const p = c.p, P = p.path.length > 14 ? [...p.path.slice(0, 7), { name: '…', line: -1 }, ...p.path.slice(-6)] : p.path, used = [...new Set([...p.path.map(x => x.line).filter(x => x >= 0), ...c.said >= 0 && !c.ok ? [c.said] : [], ...p.bad >= 0 ? [p.bad] : []])].sort((a, b) => a - b), rows = used.length > 6 ? [...used.slice(0, 3), ...used.slice(-3)] : used;
      return [
        { kind: 'cells', label: p.bad < 0 ? `Program ${p.id} fits, but you stopped it at the red line` : c.ok ? `Program ${p.id} was stopped at the right line, the last one here${c.late > 0 ? `, but ${c.late} ticks late` : ''}` : `Program ${p.id}: these lines cannot all be true. Lit: the first mistake. ${c.said < 0 ? 'You allowed it' : 'Red: yours'}`, v: rows.map(i => clip(`${i} ${say(p.lines[i])}`, 30)), mark: rows.flatMap((x, i) => x === p.bad ? [i] : []), bad: c.ok ? [] : rows.flatMap((x, i) => x === c.said ? [i] : []) },
        P.length > 1 && (!c.ok || c.late <= 0) ? { kind: 'graph', label: `Why: ${p.why}. A number on a link is its line`, nodes: P.map((x, i) => ({ x: .04 + .92 * i / (P.length - 1), y: i % 2 ? .75 : .3, name: x.name, s: !i || i === P.length - 1 ? 3 : 1 })), edges: P.slice(0, -1).map((x, i) => ({ a: i, b: i + 1, s: x.line === p.bad ? 3 : 1, ...x.line >= 0 ? { w: x.line } : {} })) } : bars,
      ];
    },
    hints: [
      'On the first evening every kind is known from the top down. Then the radio comes. Look at the chain on the board: two ends that do not agree, and names between them. What did your program know at each link when it read it?',
      'hear a, then copy b a. You know nothing about a and nothing about b. But you do know something about the two of them. Where could you write that down, so that it is still useful 200 lines later? And why does a rehearsal find some mistakes and never others?',
      'Do not store a kind for each name. Store groups: names that must be of the same kind are in one group, and the group has the kind, or nothing yet. copy joins two groups. When two groups with kinds are joined, the kinds must agree. A list is a kind with another group inside it. So what else must be joined when two lists turn out to be the same? And before a group gets the kind "list of X", look whether X leads back to the same group.',
      'class Group:\n    def __init__(self, kind=None, inside=None):\n        self.up = None          # set when it joins another group\n        self.kind = kind\n        self.inside = inside    # for a list: the group of its things\n\ndef top(g):                     # follow .up to the end\n    ...\n\ndef join(a, b):                 # False if they cannot be the same\n    a, b = top(a), top(b)\n    if a is b: return True\n    if a.kind and b.kind:\n        # different kinds? Two lists?\n    ...\n\n# add a b c:  join each name with Group(\'number\')\n# pack a b:   join a with Group(\'list\', group of b)',
    ],
    card: { name: 'Type inference by unification (Hindley-Milner, without its generic functions)', plain: 'Give every unknown type a name of its own, and let each line of code say which types must be equal. The first line that makes two different types equal is the mistake.', work: 'Rust, Haskell, OCaml and Swift find types in this way, and TypeScript, Go and mypy do simpler versions that mostly go in one direction. Joining groups is union-find, and the forbidden list that holds itself is called the occurs check. A type checker reads every branch, so it finds what tests miss. The price is that it also refuses some programs that would never have failed, because the bad branch was never used. Real languages add functions that work for any type, and objects with fields, and that is where most of the difficulty is.', practise: 'LeetCode 990 (Satisfiability of Equality Equations) and 721 (Accounts Merge) are the joining part. Then run mypy --strict on an old Python file of yours and read its first complaint.', say: 'What can a type checker find that a test cannot, and the other way round?', twist: 'fn same(x) returns x. Used with a number on line 5 and with a text on line 9, it is no mistake at all. In your program it would be one. What must happen at each use of same?' },
    found: ['The cranes ran all night and nobody looked up once. Yara notes it as "3 a.m.: nothing". She underlines the word nothing.', 'One of the programs is from the crane over the fish market. Somebody has already corrected it, with chalk, on the crane.'],
  },
  {
    id: 'small-steps', place: 'network', storm: .5, words: ['Done right', 'Wrong or late', 'Still to do'],
    title: 'Small steps', job: 'Teach the harbour machine to do whole programs', need: [1, .95, .95], sizes: ['8 short programs', '24 programs with loops', '24 programs with long loops'], par: 172106,
    brief: ['The harbour machine stands in the last room. It is fast, and it understands almost nothing. It has a tray for 16 numbers, and it can do small steps: put a number on the tray, add the top two, jump to another step. "It never misunderstands me," says Yara. "I like it very much."',
      'Each order brings a program in the form of a tree. Do what the program says: read the water gauge, speak its numbers and ring its bells, all in the right order. Only the machine can see the gauge, and the water never stands still. You can give the machine as many steps at once as you like. But every trip to it takes 200 ticks, whether you bring one step or two hundred.',
      'The names keep their values between two trips for the same order. The tray does not: it is empty when a trip begins. When a step is impossible, the machine jams, and that order is lost.',
      'The program you find on the desk is correct. It walks through the tree and takes each small sum to the machine. When the loops grow longer, watch how often it walks.'],
    calls: [
      ['is_open()', 'free', 'True while orders are still coming or waiting'], ['wait()', '1 tick', 'Sleep until the tray has an order'], ['take()', '2 ticks', 'Pick up the oldest order. It has .program, a list of lines, and .due'],
      ['run(order, steps)', '200 ticks, 1 for each step you bring, and 1 for each step done', 'The machine does the steps from the first to the end of the list. A trip may take 20,000 steps at most. Returns the number on top of the tray, or None'], ['finish(order)', '5 ticks', 'All is done. Yara checks what was read, said and rung, and in which order'],
      ['(\'let\', name, value), (\'say\', value), (\'do\', value)', 'part of a program', 'Save a value under a name. Speak a value. Work out a value and forget it, which is used to ring a bell'], ['(\'if\', test, lines, other_lines)', 'part of a program', 'Both parts are lists and can be empty. 0 means no, anything else means yes'], ['(\'while\', test, lines), (\'break\',)', 'part of a program', 'break leaves the nearest while around it'],
      ['values', 'part of a line', 'A number, a name, or (\'+\', a, b) and the same with - * // < and ==. a is worked out before b. (\'ring\', a) rings a times and gives the number of all rings so far. (\'not\', a)'], ['(\'gauge\',)', 'part of a line', 'The height of the water, 0 to 60. The water moves, so every look may give another number'], ['(\'and\', a, b), (\'or\', a, b)', 'part of a line, 1 or 0', 'and looks at b only if a is yes. or looks at b only if a is no'],
      ['push n, load name, save name', 'part of a trip', 'Written (\'push\', 5). save takes the top number off the tray'], ['add, sub, mul, div, less, same', 'part of a trip', 'Written (\'add\',). They take two numbers off the tray and put one on it. For a - b, bring a first. not takes one number and gives 1 for 0, else 0'], ['gauge', 'part of a trip', 'Written (\'gauge\',). Reads the gauge and puts the number on the tray'],
      ['jump n, jump_if_not n', 'part of a trip', 'Go on at step n, counted from 0 in this list. n can be the length of the list: that is the end. jump_if_not takes a number off the tray and jumps if it is 0'], ['drop, say, ring', 'part of a trip', 'drop takes the top number off the tray. say speaks it. ring rings that often and puts the number of all rings so far on the tray'],
    ],
    start: `STEP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}

def steps_for(value):
    # The steps that leave this value on the tray.
    if isinstance(value, int):
        return [('push', value)]
    if isinstance(value, str):
        return [('load', value)]
    if value[0] == 'gauge':
        return [('gauge',)]
    if value[0] == 'ring':
        return steps_for(value[1]) + [('ring',)]
    return steps_for(value[1]) + steps_for(value[2]) + [(STEP[value[0]],)]

def is_yes(order, test):
    what = test[0] if isinstance(test, tuple) else ''
    if what == 'and':
        return is_yes(order, test[1]) and is_yes(order, test[2])
    if what == 'or':
        return is_yes(order, test[1]) or is_yes(order, test[2])
    if what == 'not':
        return not is_yes(order, test[1])
    return run(order, steps_for(test)) != 0

def do(order, lines):
    # Walks through the lines. Returns True after a break.
    for line in lines:
        what = line[0]
        if what == 'let':
            run(order, steps_for(line[2]) + [('save', line[1])])
        elif what == 'say':
            run(order, steps_for(line[1]) + [('say',)])
        elif what == 'do':
            run(order, steps_for(line[1]))
        elif what == 'if':
            if do(order, line[2] if is_yes(order, line[1]) else line[3]):
                return True
        elif what == 'while':
            while is_yes(order, line[1]):
                if do(order, line[2]):
                    break
        elif what == 'break':
            return True
    return False

while is_open():
    wait()
    order = take()
    do(order, order.program)
    finish(order)
`,
    setup(r, w) {
      const n = [8, 24, 24][w], O: Work[] = []; let t = 0;
      for (let i = 0; i < n; i++) { // The second wave begins with short programs, so the first idea works for a while and then stops working.
        const short = w === 1 && i < 8, p = jobOf(r.rnd, short ? 0 : w, w === 2 ? between(r.rnd, 90, 150) : between(r.rnd, 40, 65)), S = build(p), want: (number | string)[] = [], seed = Math.floor(r.rnd() * 1e6), g = drive(S, new Map(), want, { n: 0 }, { seed, n: 0 }); if (g.jam) throw Error(g.jam); const plain = TRIP + S.length + g.ran + 40, each = Math.round(w && !short ? plain * 2 + S.length * 40 : plain * 11 + 600); O.push({ id: i + 1, p, plain: each, want, log: [], names: new Map(), bells: { n: 0 }, water: { seed, n: 0 }, trips: 0, ran: 0, last: null, steps: [], why: '', miss: -1 }); r.letter(t, t + each * 2.5, i % 40, { program: blockOf(p) }, 'order'); t += each }
      r.world = { O, bars: [] as Bar[], shown: null, wrong: false }; r.dawn = Math.round(t * 1.6 + 3000);
    },
    api: r => {
      const end = (l: Letter, o: Work, why: string) => { o.why = why; const used = spent(r), late = r.vm.now - l.due; settle(r, l, why); keep(r.world.bars, { v: 100 * used / o.plain, bad: !!why || late > 0 }, 24); show(r, { o, late }, !!why || late > 0); return null };
      return {
        run: (vm, [h, x]) => {
          const old = r.byHost.get(h); if (old?.state === 'gone' && (r.world.O[(old.h.at.id as number) - 1] as Work).last?.jam) { r.spend(40); return null } const l = r.held(h, 'run'), o: Work = r.world.O[(l.h.at.id as number) - 1], a = items(x); if (!a) raise('TypeError', `run() needs the order and a list of steps, not ${typeName(x ?? null)}`); if (a!.length > LONG) raise('ValueError', `one trip cannot take ${a!.length} steps. ${LONG.toLocaleString('en')} is the most`);
          const steps = a!.map((q, i): Step => {
            const s = items(q) ?? [q], op = s[0], what = `step ${i}, ${vm.repr(q).slice(0, 40)},`; if (typeof op !== 'string' || !ARG.includes(op) && !BARE.includes(op)) raise('ValueError', `${what} is not a step the machine knows. Steps look like ('push', 5) or ('add',)`);
            if (BARE.includes(op)) { if (s.length > 1) raise('ValueError', `${what} has too much in it. ${op} stands alone: ('${op}',)`); return [op] } if (s.length !== 2) raise('ValueError', `${what} needs one thing after ${op}`);
            if (op === 'load' || op === 'save') { if (typeof s[1] !== 'string') raise('TypeError', `${what} needs a name after ${op}, not ${typeName(s[1])}`) } else { const v = typeof s[1] === 'boolean' ? +s[1] : s[1]; if (typeof v !== 'number') raise('TypeError', `${what} needs a whole number after ${op}, not ${typeName(s[1])}`); if (op !== 'push' && (v < 0 || v > a!.length)) raise('ValueError', `${what} jumps out of the list. It has ${a!.length} steps, so n goes from 0 to ${a!.length}`); return [op, v] } return [op, s[1]];
          });
          o.trips++; o.steps = steps; r.spend(TRIP + steps.length); if ((l.state as string) !== 'hand') return null; const rung = o.bells.n, g = drive(steps, o.names, o.log, o.bells, o.water); o.last = g; o.ran += g.ran; r.spend(g.ran); if (o.bells.n > rung) r.emit('knock');
          if (g.jam) { r.emit('strike'); end(l, o, `order ${o.id} jammed at step ${g.at}, ${steps[g.at].join(' ')}: ${g.jam}`); return null } return g.tray.length ? g.tray[g.tray.length - 1] : null;
        },
        finish: (_v, [h]) => {
          const old = r.byHost.get(h); if (old?.state === 'gone' && (r.world.O[(old.h.at.id as number) - 1] as Work).last?.jam) { r.spend(5); return null } const l = r.held(h, 'finish'), o: Work = r.world.O[(l.h.at.id as number) - 1]; r.spend(5);
          let i = 0; while (i < o.want.length && o.want[i] === o.log[i]) i++; if (i === o.want.length && i === o.log.length) return end(l, o, ''); o.miss = i; const should = (x: number | string) => typeof x === 'number' ? `say ${x}` : x.startsWith('g') ? 'read the gauge' : x, did = (x: number | string) => typeof x === 'number' ? `said ${x}` : x.startsWith('g') ? 'read the gauge' : x.replace('ring', 'rang');
          return end(l, o, `order ${o.id}, result ${i + 1}: ` + (i >= o.log.length ? `it should ${should(o.want[i])}, but nothing more came` : i >= o.want.length ? `it should be over, but the machine ${did(o.log[i])}` : `it should ${should(o.want[i])}, but the machine ${did(o.log[i])}`));
        },
      };
    },
    view: r => {
      const w = r.world, c: { o: Work; late: number } | null = w.shown; if (!c) return [{ kind: 'cells', label: 'The machine has done nothing yet', v: [null] }];
      const o = c.o, g = o.last, hot = g ? g.jam ? g.at : g.hits.indexOf(Math.max(...g.hits)) : 0, a = Math.max(0, Math.min(hot - 3, o.steps.length - 6)), tray = g ? g.tray : [], bad = !!g?.jam, at = Math.max(0, o.miss - 7), both = Math.max(o.want.length, o.log.length);
      return [
        { kind: 'cells', label: bad ? `Order ${o.id} jammed at the red step: ${g!.jam.split('.')[0]}` : o.trips > 1 ? `Order ${o.id} took ${o.trips} trips. This was the last one, with ${o.steps.length} step${o.steps.length === 1 ? '' : 's'}` : `Order ${o.id} was one trip. The lit step ran ${g?.hits[hot] ?? 0} time${g?.hits[hot] === 1 ? '' : 's'}, the most of all`, v: o.steps.length ? o.steps.slice(a, a + 6).map((s, i) => `${a + i} ${s.join(' ')}`) : ['no steps'], mark: bad || !o.steps.length ? [] : [hot - a], bad: bad ? [hot - a] : [] },
        ...o.miss >= 0 ? [{ kind: 'cells', label: `What order ${o.id} did, one thing after the other. Red: ${o.miss < o.want.length ? `here it should be ${o.want[o.miss]}` : 'it should be over here'}`, v: [...o.log.slice(at, at + 14), ...o.log.length <= o.miss && both > o.log.length ? ['nothing'] : []], bad: [o.miss - at] } as Panel] : !bad && !tray.length ? [] : [{ kind: 'cells', label: bad ? 'The tray at that moment, 16 places' : `The tray after that trip. Nobody used what is left on it`, v: Array.from({ length: TRAY }, (_, i) => tray[i] ?? null), bad: bad && tray.length >= TRAY ? span(0, TRAY) : [], mark: bad ? [] : [tray.length - 1] } as Panel],
        ...o.why ? [] : [effort(`Time used, in % of what you have. Order ${o.id}: ${o.trips} trip${o.trips === 1 ? '' : 's'} at ${TRIP} ticks, ${o.ran} steps${c.late > 0 ? ', late' : ''}`, w.bars, 100)],
      ];
    },
    hints: [
      'Nothing is wrong with the results, only with the time. Look at the number of trips on the board. For a loop that goes round 100 times, how often does your program work out the same steps for the same line?',
      'The machine can jump. So it could go round the loop by itself, in one trip, if all the steps were in one list. What would the steps for a while look like? At which moment do you know the number that jump_if_not needs?',
      'Write one function that adds the steps of a line to one long list, for every kind of line. For if and while, first add a jump with no number, remember its place, and fill it in when you know where to go. Keep one list for the whole program, or the numbers will be wrong as soon as a loop stands inside an if. Then think about the tray: a line should leave it as it found it. What does do leave behind, and what happens after 16 rounds?',
      'steps = []\n\ndef hole(what):             # a jump whose goal is not known yet\n    steps.append(None)\n    return len(steps) - 1\n\n# while test: body\nstart = len(steps)\n#   the steps for test\nout = hole()\n#   the steps for the body. A break is one more hole: remember it\nsteps.append((\'jump\', start))\nsteps[out] = (\'jump_if_not\', ... )\n#   and the holes of every break in this body go to ... ?\n\n# (\'and\', a, b): if a is no, never touch b.\n# That is an if, and both ways must leave one number on the tray.',
    ],
    card: { name: 'A bytecode compiler and a stack machine, with backpatching', plain: 'Read the tree once and write it down as one flat row of small steps. A loop is then only a jump back.', work: 'CPython does this when it first imports a file, and keeps the steps in a .pyc file. The machine that does them is a loop over a stack, much like tonight. The JVM, .NET, Lua and WebAssembly have the same idea, although Lua uses numbered boxes instead of a stack. A line whose value nobody wants really does end in a step called POP_TOP, and and really is a jump: that is why x and x.name is safe. In a real interpreter, walking the tree is perhaps two to ten times slower, not a hundred. Tonight the trips make the price easy to see. Tonight\'s language also has no functions. They need one more thing: a frame for each call, with its own names and the place to come back to.', practise: 'Run python -c "import dis; dis.dis(compile(\'while a and b: f(a)\', \'\', \'exec\'))" and find your holes. Then LeetCode 150 (Evaluate Reverse Polish Notation), and Project 7 of nand2tetris.', say: 'Why is bytecode faster than walking the syntax tree, if both do the same sums? And what is backpatching?', twist: 'Your steps for a while jump twice in every round: once at the test, once at the end. Put the test at the bottom and it is one jump. Try it, and compare the ticks.' },
    found: ['The machine rings the last bell and stops. It does not ask whether that was all. "It was," says Yara, to be exact.', 'In the back of the room stands a shelf with a label: "Sentences that were cheaper to change than the machine". It is quite full.'],
  },
];
