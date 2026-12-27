// Syntax tree -> bytecode. Variables live in env arrays, closures reach outwards by (depth, index).
import { parse, SyntaxErr, type Node } from './parse.ts';
export const O = { CONST: 0, LOADL: 1, LOADU: 2, LOADG: 3, STOREL: 4, STOREU: 5, STOREG: 6, POP: 7, DUP: 8, DUP2: 9, ROT2: 10, ROT3: 11, BIN: 12, CMP: 13, NOT: 14, UN: 15, JMP: 16, JF: 17, JFK: 18, JTK: 19, ATTR: 20, SETATTR: 21, INDEX: 22, SETINDEX: 23, DELINDEX: 24, SLICE: 25, CALL: 26, CALLM: 27, RET: 28, ITER: 29, NEXT: 30, LIST: 31, TUPLE: 32, DICT: 33, SET: 34, FSTR: 35, FMT: 36, UNPACK: 37, FUNC: 38, CLASS: 39, TRY: 40, ENDTRY: 41, RAISE: 42, MATCH: 43, IMPORT: 44, YIELD: 45, DEL: 46, SPREAD: 47, FLT: 48, FROM: 49, ACC: 50, DELATTR: 51, AUG: 52, PUSHEX: 53, POPEX: 54, YF: 55, SUPER: 56, MAPS: 57, WITH: 58, EXARGS: 59 } as const;
export type Proto = { name: string; file: string; ops: number[]; args: any[]; lines: number[]; names: string[]; /** Plain parameters, then keyword-only ones: names holds both first, then *args, then **kwargs. */ np: number; nd: number; nk: number; kd: number[]; star: number; dstar: number; gen: boolean; line: number; doc: string | null; ann: string[]; cls: number };
/** What has to be tidied up when break, continue or return leaves a block early. */
type Blk = { k: 'loop'; brk: number[]; cont: number; forl: boolean } | { k: 'try' } | { k: 'exc' } | { k: 'nof' } | { k: 'fin'; run: () => void };
class Scope { p: Proto; idx = new Map<string, number>(); up: Scope | null; kind: 'mod' | 'fn' | 'cls'; globals = new Set<string>(); nonlocals = new Set<string>(); blk: Blk[] = []; tmps = 0;
  constructor(p: Proto, up: Scope | null, kind: 'mod' | 'fn' | 'cls') { this.p = p; this.up = up; this.kind = kind } }

/** Names given a value by := inside a comprehension belong to the function around it. */
const walrus = (n: any, s: Set<string>): void => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walrus(x, s)); return } if (n.t === 'Lambda') return; if (n.t === 'Walrus') s.add(n.n); for (const k in n) walrus(n[k], s) };
function assigned(body: any, s: Set<string>, g: Set<string>, nl: Set<string>, y: { v: boolean }, comp = false) {
  const tg = (n: Node) => { if (n.t === 'Name') s.add(n.n); else if (n.t === 'Tuple' || n.t === 'List') n.v.forEach(tg); else if (n.t === 'Star') tg(n.e); else w(n) };
  const w = (n: any): void => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(w); return }
    switch (n.t) {
      case 'Def': case 'Class': s.add(n.n); w(n.deco); w(n.bases); [...n.ps ?? [], ...n.ko ?? []].forEach((p: any) => w(p.d)); return;
      case 'Lambda': [...n.ps, ...n.ko].forEach((p: any) => w(p.d)); return;
      case 'Comp': w(n.cl[0].it); if (!comp) { walrus(n.e, s); walrus(n.cl, s) } return;
      case 'Assign': n.ts.forEach(tg); w(n.e); return;
      case 'Aug': tg(n.v); w(n.e); return;
      case 'For': tg(n.v); w(n.it); w(n.b); w(n.e); return;
      case 'Walrus': if (!comp) s.add(n.n); w(n.e); return;
      case 'Bind': s.add(n.n); w(n.e); return;
      case 'With': w(n.e); if (n.v) tg(n.v); w(n.b); return;
      case 'AccInit': s.add('.r'); return;
      case 'Import': n.ms.forEach((x: any) => s.add(x[1])); return;
      case 'From': n.n?.forEach((x: any) => s.add(x[1])); return;
      case 'Global': n.n.forEach((x: string) => g.add(x)); return;
      case 'Nonlocal': n.n.forEach((x: string) => nl.add(x)); return;
      case 'Del': n.v.forEach(tg); return;
      case 'Yield': case 'YieldFrom': y.v = true; w(n.e); return;
      case 'H': if (n.as) s.add(n.as);
    }
    for (const k in n) if (k !== 't' && k !== 'line') w(n[k]);
  };
  w(body);
}

export function compile(src: string, file = 'main'): Proto {
  const tree = parse(src);
  const mk = (name: string, line: number): Proto => ({ name, file, ops: [], args: [], lines: [], names: [], np: 0, nd: 0, nk: 0, kd: [], star: -1, dstar: -1, gen: false, line, doc: null, ann: [], cls: -1 });
  const fn = (n: Node, up: Scope): Proto => {
    const p = mk(n.n, n.line), sc = new Scope(p, up, n.t === 'Class' ? 'cls' : 'fn');
    const s = new Set<string>(), y = { v: false }; assigned(n.b, s, sc.globals, sc.nonlocals, y, n.n === '<comprehension>'); p.gen = y.v;
    const pos: any[] = n.ps || [], ko: any[] = n.ko || [], ps: string[] = [...pos, ...ko].map(x => x.n); p.np = pos.length; p.nk = ko.length; p.nd = pos.filter(x => x.d).length; let d = p.nd; p.kd = ko.map(x => x.d ? d++ : -1);
    if (n.star) { p.star = ps.length; ps.push(n.star) } if (n.dstar) { p.dstar = ps.length; ps.push(n.dstar) } if (sc.kind === 'cls') { p.cls = 0; ps.push('.cls'); p.ann = n.b.filter((x: Node) => x.ann).map((x: Node) => x.ann) }
    if (n.b[0]?.t === 'Expr' && n.b[0].e.t === 'Str') p.doc = n.b[0].e.v;
    for (const x of [...ps, ...s]) if (!sc.idx.has(x) && !sc.globals.has(x) && !sc.nonlocals.has(x)) { sc.idx.set(x, p.names.length); p.names.push(x) }
    gen(sc, n.b); emit(sc, O.CONST, null, n.line); emit(sc, O.RET, 0, n.line); return p;
  };
  const emit = (s: Scope, op: number, a: any, line: number) => { s.p.ops.push(op); s.p.args.push(a); s.p.lines.push(line); return s.p.ops.length - 1 };
  const find = (s: Scope, n: string): [number, number] | null => {
    if (s.kind === 'mod' || s.globals.has(n)) return null;
    if (s.idx.has(n)) return [0, s.idx.get(n)!];
    let d = 0; for (let u: Scope | null = s; u && u.kind !== 'mod'; u = u.up) { if (u !== s && (u.kind !== 'cls' || n === '.cls') && u.idx.has(n) && !u.globals.has(n)) return [d, u.idx.get(n)!]; d++ } return null;
  };
  const load = (s: Scope, n: string, l: number) => { const r = find(s, n); if (!r) emit(s, O.LOADG, n, l); else if (!r[0]) emit(s, O.LOADL, r[1], l); else emit(s, O.LOADU, r, l) };
  const store = (s: Scope, n: string, l: number) => { const r = find(s, n); if (!r) { if (s.nonlocals.has(n)) throw new SyntaxErr(`No outer variable called ${n}.`, l); emit(s, O.STOREG, n, l) } else if (!r[0]) emit(s, O.STOREL, r[1], l); else emit(s, O.STOREU, r, l) };
  const tmp = (s: Scope) => { const n = '.t' + s.tmps++; if (s.kind !== 'mod') { s.idx.set(n, s.p.names.length); s.p.names.push(n) } return n };
  /** self.__x inside class A is really self._A__x, so a subclass cannot overwrite it by accident. */
  const priv = (s: Scope, n: string) => { if (!n.startsWith('__') || n.endsWith('__')) return n; for (let u: Scope | null = s; u; u = u.up) if (u.kind === 'cls') return '_' + u.p.name.replace(/^_+/, '') + n; return n };
  /** Leaves every block above position `to`, running finally and with on the way out. */
  const unwind = (s: Scope, to: number, l: number, what: string) => {
    const all = s.blk; for (let i = all.length - 1; i > to; i--) { const b = all[i]; s.blk = all.slice(0, i); if (b.k === 'nof') { s.blk = all; throw new SyntaxErr(`"${what}" inside finally would hide errors. Put it after the whole try.`, l) } if (b.k === 'try' || b.k === 'fin') emit(s, O.ENDTRY, 0, l); else if (b.k === 'exc') emit(s, O.POPEX, 0, l); if (b.k === 'fin') b.run() } s.blk = all;
  };
  const inside = (s: Scope, b: Blk, f: () => void) => { s.blk = [...s.blk, b]; f(); s.blk = s.blk.slice(0, -1) };
  const assign = (s: Scope, n: Node) => {
    const l = n.line;
    if (n.t === 'Name') store(s, n.n, l);
    else if (n.t === 'Attr') { ex(s, n.e); emit(s, O.SETATTR, priv(s, n.n), l) }
    else if (n.t === 'Index') { ex(s, n.e); ex(s, n.ix); emit(s, O.SETINDEX, 0, l) }
    else { const st = n.v.findIndex((x: Node) => x.t === 'Star'); emit(s, O.UNPACK, [n.v.length, st], l); n.v.forEach((x: Node) => assign(s, x.t === 'Star' ? x.e : x)) }
  };
  const patch = (s: Scope, i: number) => { s.p.args[i] = s.p.ops.length };
  const mkfn = (s: Scope, n: Node) => { let c = 0; [...n.ps, ...n.ko].forEach((p: any) => { if (p.d) { ex(s, p.d); c++ } }); emit(s, O.FUNC, [fn(n, s), c], n.line) };
  const deco = (s: Scope, n: Node, f: () => void) => { n.deco.forEach((d: Node) => ex(s, d)); f(); n.deco.forEach(() => emit(s, O.CALL, [1, [], false], n.line)); store(s, n.n, n.line) };
  const exs = (s: Scope, v: Node[]) => { const star = v.some(x => x.t === 'Star'); v.forEach(x => { if (x.t === 'Star') { ex(s, x.e); emit(s, O.SPREAD, 0, x.line) } else ex(s, x) }); return star };
  const gen = (s: Scope, b: Node[] | null) => { if (b) for (const n of b) st(s, n) };
  const st = (s: Scope, n: Node) => {
    const l = n.line;
    switch (n.t) {
      case 'Pass': case 'Global': case 'Nonlocal': return;
      case 'Expr': ex(s, n.e); emit(s, O.POP, 0, l); return;
      case 'Assign': ex(s, n.e); n.ts.forEach((t: Node, i: number) => { if (i < n.ts.length - 1) emit(s, O.DUP, 0, l); assign(s, t) }); return;
      case 'Aug':
        if (n.v.t === 'Name') { load(s, n.v.n, l); ex(s, n.e); emit(s, O.AUG, n.op, l); store(s, n.v.n, l) }
        else if (n.v.t === 'Attr') { ex(s, n.v.e); emit(s, O.DUP, 0, l); emit(s, O.ATTR, priv(s, n.v.n), l); ex(s, n.e); emit(s, O.AUG, n.op, l); emit(s, O.ROT2, 0, l); emit(s, O.SETATTR, priv(s, n.v.n), l) }
        else { ex(s, n.v.e); ex(s, n.v.ix); emit(s, O.DUP2, 0, l); emit(s, O.INDEX, 0, l); ex(s, n.e); emit(s, O.AUG, n.op, l); emit(s, O.ROT3, 0, l); emit(s, O.SETINDEX, 0, l) }
        return;
      case 'If': { ex(s, n.c); const j = emit(s, O.JF, 0, l); gen(s, n.b); if (n.e) { const k = emit(s, O.JMP, 0, l); patch(s, j); gen(s, n.e); patch(s, k) } else patch(s, j); return }
      case 'While': { const top = s.p.ops.length; ex(s, n.c); const j = emit(s, O.JF, 0, l), lp = { k: 'loop' as const, brk: [] as number[], cont: top, forl: false }; inside(s, lp, () => gen(s, n.b)); emit(s, O.JMP, top, l); patch(s, j); gen(s, n.e); lp.brk.forEach(b => patch(s, b)); return }
      case 'For': { ex(s, n.it); emit(s, O.ITER, 0, l); const top = emit(s, O.NEXT, 0, l); assign(s, n.v); const lp = { k: 'loop' as const, brk: [] as number[], cont: top, forl: true }; inside(s, lp, () => gen(s, n.b)); emit(s, O.JMP, top, l); patch(s, top); gen(s, n.e); lp.brk.forEach(b => patch(s, b)); return }
      case 'Break': case 'Continue': { const w = n.t.toLowerCase(), i = s.blk.findLastIndex(b => b.k === 'loop'); if (i < 0) throw new SyntaxErr(`"${w}" only works inside a loop.`, l); const lp = s.blk[i] as Blk & { k: 'loop' }; unwind(s, i, l, w); if (n.t === 'Break') { if (lp.forl) emit(s, O.POP, 0, l); lp.brk.push(emit(s, O.JMP, 0, l)) } else emit(s, O.JMP, lp.cont, l); return }
      case 'Return': if (s.kind !== 'fn') throw new SyntaxErr('"return" only works inside a function.', l); if (n.v) ex(s, n.v); else emit(s, O.CONST, null, l); if (s.blk.some(b => b.k === 'fin' || b.k === 'nof')) unwind(s, -1, l, 'return'); emit(s, O.RET, 0, l); return;
      case 'Def': deco(s, n, () => mkfn(s, n)); return;
      case 'Class': deco(s, n, () => { n.bases.forEach((b: Node) => ex(s, b)); emit(s, O.CLASS, [fn(n, s), n.bases.length], l) }); return;
      case 'Del': for (const x of n.v) { if (x.t === 'Index') { ex(s, x.e); ex(s, x.ix); emit(s, O.DELINDEX, 0, l) } else if (x.t === 'Attr') { ex(s, x.e); emit(s, O.DELATTR, priv(s, x.n), l) } else { const r = find(s, x.n); emit(s, O.DEL, r ? r : x.n, l) } } return;
      case 'Raise': if (n.v) ex(s, n.v); if (n.from) ex(s, n.from); emit(s, O.RAISE, n.from ? 2 : n.v ? 1 : 0, l); return;
      case 'Assert': { ex(s, n.c); const j = emit(s, O.JF, 0, l), k = emit(s, O.JMP, 0, l); patch(s, j); emit(s, O.LOADG, 'AssertionError', l); if (n.m) ex(s, n.m); emit(s, O.CALL, [n.m ? 1 : 0, [], false], l); emit(s, O.RAISE, 1, l); patch(s, k); return }
      case 'Import': for (const [m, as] of n.ms) { emit(s, O.IMPORT, m, l); store(s, as, l) } return;
      case 'From': emit(s, O.IMPORT, n.m, l); if (!n.n) { if (s.kind !== 'mod') throw new SyntaxErr('"import *" only works at the top of the file.', l); emit(s, O.FROM, null, l) } else { for (const [a, b] of n.n) { emit(s, O.DUP, 0, l); emit(s, O.FROM, a, l); store(s, b, l) } emit(s, O.POP, 0, l) } return;
      case 'AccInit': emit(s, n.kind === 'List' ? O.LIST : n.kind === 'Set' ? O.SET : O.DICT, n.kind === 'Dict' ? 0 : [0, false], l); store(s, '.r', l); return;
      case 'Acc': (n.kind === 'Dict' ? n.e.v : [n.e]).forEach((x: Node) => ex(s, x)); emit(s, O.ACC, [n.kind, s.idx.get('.r')], l); return;
      case 'Try': {
        if (n.f) { // the finally code is written out once for each way of leaving the block
          const run = () => inside(s, { k: 'nof' }, () => gen(s, n.f)), t = emit(s, O.TRY, 0, l); inside(s, { k: 'fin', run }, () => n.hs.length ? st(s, { ...n, f: null } as Node) : gen(s, n.b)); emit(s, O.ENDTRY, 0, l); run(); const j = emit(s, O.JMP, 0, l); patch(s, t);
          emit(s, O.PUSHEX, 0, l); inside(s, { k: 'exc' }, run); emit(s, O.RAISE, 3, l); patch(s, j); return;
        }
        const t = emit(s, O.TRY, 0, l); inside(s, { k: 'try' }, () => gen(s, n.b)); emit(s, O.ENDTRY, 0, l); gen(s, n.e); const ends = [emit(s, O.JMP, 0, l)]; patch(s, t); emit(s, O.PUSHEX, 0, l);
        for (const h of n.hs) { let j = -1; if (h.ty) { emit(s, O.DUP, 0, h.line); ex(s, h.ty); emit(s, O.MATCH, 0, h.line); j = emit(s, O.JF, 0, h.line) } if (h.as) store(s, h.as, h.line); else emit(s, O.POP, 0, h.line); inside(s, { k: 'exc' }, () => gen(s, h.b)); emit(s, O.POPEX, 0, h.line); ends.push(emit(s, O.JMP, 0, h.line)); if (j >= 0) patch(s, j); else break }
        emit(s, O.RAISE, 3, l); ends.forEach(e => patch(s, e)); return;
      }
      case 'With': {
        const m = tmp(s), call = (f: string, a: () => void, c: number) => { load(s, m, l); a(); emit(s, O.CALLM, [c, [], false, f], l) }, no = () => { for (let i = 0; i < 3; i++) emit(s, O.CONST, null, l) };
        ex(s, n.e); emit(s, O.WITH, 0, l); store(s, m, l); call('__enter__', () => { }, 0); if (n.v) assign(s, n.v); else emit(s, O.POP, 0, l);
        const run = () => { call('__exit__', no, 3); emit(s, O.POP, 0, l) }, t = emit(s, O.TRY, 0, l); inside(s, { k: 'fin', run }, () => gen(s, n.b)); emit(s, O.ENDTRY, 0, l); run(); const j = emit(s, O.JMP, 0, l); patch(s, t);
        emit(s, O.PUSHEX, 0, l); call('__exit__', () => emit(s, O.EXARGS, 0, l), 3); const k = emit(s, O.JF, 0, l); emit(s, O.POPEX, 0, l); emit(s, O.POP, 0, l); const e = emit(s, O.JMP, 0, l); patch(s, k); emit(s, O.RAISE, 3, l); patch(s, j); patch(s, e); return;
      }
    }
    throw new SyntaxErr(`${n.t} is not supported here yet.`, l);
  };
  const ex = (s: Scope, n: Node): void => {
    const l = n.line;
    switch (n.t) {
      case 'Int': case 'Str': case 'Const': emit(s, O.CONST, n.v, l); return;
      case 'Flt': emit(s, O.FLT, n.v, l); return;
      case 'Name': load(s, n.n, l); return;
      case 'Bin': ex(s, n.a); ex(s, n.b); emit(s, O.BIN, n.op, l); return;
      case 'Un': ex(s, n.e); emit(s, O.UN, n.op, l); return;
      case 'Not': ex(s, n.e); emit(s, O.NOT, 0, l); return;
      case 'Bool': { ex(s, n.a); const j = emit(s, n.op === 'and' ? O.JFK : O.JTK, 0, l); ex(s, n.b); patch(s, j); return }
      case 'Cond': { ex(s, n.c); const j = emit(s, O.JF, 0, l); ex(s, n.a); const k = emit(s, O.JMP, 0, l); patch(s, j); ex(s, n.b); patch(s, k); return }
      case 'Cmp': { ex(s, n.a); const js: number[] = []; n.ops.forEach((op: string, i: number) => { ex(s, n.v[i]); if (i < n.ops.length - 1) { emit(s, O.DUP, 0, l); emit(s, O.ROT3, 0, l); emit(s, O.CMP, op, l); js.push(emit(s, O.JFK, 0, l)) } else emit(s, O.CMP, op, l) }); if (js.length) { const e = emit(s, O.JMP, 0, l); js.forEach(j => patch(s, j)); emit(s, O.ROT2, 0, l); emit(s, O.POP, 0, l); patch(s, e) } return }
      case 'Attr': ex(s, n.e); emit(s, O.ATTR, priv(s, n.n), l); return;
      case 'Index': ex(s, n.e); ex(s, n.ix); emit(s, O.INDEX, 0, l); return;
      case 'Slice': for (const x of [n.lo, n.hi, n.st]) if (x) ex(s, x); else emit(s, O.CONST, null, l); emit(s, O.SLICE, 0, l); return;
      case 'Call': {
        if (n.f.t === 'Name' && n.f.n === 'super' && !n.args.length) { let u: Scope | null = s; while (u && u.up?.kind !== 'cls') u = u.up; if (!u || !u.p.np) throw new SyntaxErr('super() only works inside a method of a class.', l); load(s, '.cls', l); load(s, u.p.names[0], l); emit(s, O.SUPER, 0, l); return }
        const m = n.f.t === 'Attr'; ex(s, m ? n.f.e : n.f); exs(s, n.args); n.kw.forEach((k: any) => ex(s, k[1])); const a = [n.args.length, n.kw.map((k: any) => k[0]), n.star]; if (m) emit(s, O.CALLM, [...a, priv(s, n.f.n)], l); else emit(s, O.CALL, a, l); return }
      case 'List': case 'Tuple': case 'Set': { const star = exs(s, n.v); emit(s, n.t === 'List' ? O.LIST : n.t === 'Tuple' ? O.TUPLE : O.SET, [n.v.length, star], l); return }
      case 'Dict': n.v.forEach((x: Node) => ex(s, x)); emit(s, O.DICT, n.v.reduce((c: number, x: Node) => c + (x.t === 'Spread2' ? 2 : 1), 0), l); return;
      case 'FStr': n.v.forEach((x: Node) => ex(s, x)); emit(s, O.FSTR, n.v.length, l); return;
      case 'Fmt': ex(s, n.e); if (n.spec) ex(s, n.spec); emit(s, O.FMT, [n.conv, !!n.spec], l); return;
      case 'Lambda': mkfn(s, n); return;
      case 'Walrus': ex(s, n.e); emit(s, O.DUP, 0, l); store(s, n.n, l); return;
      case 'Bind': ex(s, n.e); store(s, n.n, l); emit(s, O.CONST, true, l); return;
      case 'Spread2': ex(s, n.e); emit(s, O.MAPS, 0, l); return;
      case 'YieldFrom': if (s.kind !== 'fn') throw new SyntaxErr('"yield" only works inside a function.', l); ex(s, n.e); emit(s, O.ITER, 0, l); emit(s, O.CONST, null, l); emit(s, O.YF, 0, l); return;
      case 'Yield': if (s.kind !== 'fn') throw new SyntaxErr('"yield" only works inside a function.', l); if (n.e) ex(s, n.e); else emit(s, O.CONST, null, l); emit(s, O.YIELD, 0, l); return;
      case 'Comp': { // a comprehension is a small function that is called at once: a generator, or one that fills a list, set or dict
        const acc = n.kind !== 'Gen'; let b: Node[] = [acc ? { t: 'Acc', line: l, kind: n.kind, e: n.e } : { t: 'Expr', line: l, e: { t: 'Yield', line: l, e: n.e } }];
        for (let i = n.cl.length - 1; i >= 0; i--) { const c = n.cl[i]; b = c.c ? [{ t: 'If', line: l, c: c.c, b, e: null }] : [{ t: 'For', line: l, v: c.v, it: i ? c.it : { t: 'Name', line: l, n: '.0' }, b, e: null }] }
        if (acc) b = [{ t: 'AccInit', line: l, kind: n.kind }, ...b, { t: 'Return', line: l, v: { t: 'Name', line: l, n: '.r' } }]; mkfn(s, { t: 'Lambda', line: l, n: '<comprehension>', ps: [{ n: '.0', d: null }], ko: [], star: null, b }); ex(s, n.cl[0].it); emit(s, O.CALL, [1, [], false], l); return;
      }
      case 'Star': throw new SyntaxErr('A * cannot be used here.', l);
    }
    throw new SyntaxErr(`${n.t} is not supported here yet.`, l);
  };
  const m = mk('<main>', 1), sc = new Scope(m, null, 'mod'); gen(sc, tree); emit(sc, O.CONST, null, m.lines.at(-1) || 1); emit(sc, O.RET, 0, m.lines.at(-1) || 1); return m;
}
