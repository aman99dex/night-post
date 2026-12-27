// Runs bytecode one step at a time. "now" is game time in ticks. Only touching data and acting on the world costs ticks.
import { compile, O, type Proto } from './compile.ts';
export type Val = any;
export class Flt { f: number; constructor(f: number) { this.f = f } }
export class List { a: Val[]; constructor(a: Val[]) { this.a = a } }
export class Tuple { a: Val[]; constructor(a: Val[]) { this.a = a } }
export class Dict { m = new Map<any, [Val, Val]>(); def: Val = undefined; counter = false }
export class PSet { m = new Map<any, Val>() }
export class Deque { a: Val[]; max: number | null; constructor(a: Val[], max: number | null = null) { this.a = a; this.max = max } }
export class Range { s: number; e: number; st: number; n: number; constructor(s: number, e: number, st: number) { this.s = s; this.e = e; this.st = st; this.n = Math.max(0, Math.ceil((e - s) / st)) } }
export class Slice { lo: Val; hi: Val; st: Val; constructor(lo: Val, hi: Val, st: Val) { this.lo = lo; this.hi = hi; this.st = st } }
export class View { d: Dict; k: string; constructor(d: Dict, k: string) { this.d = d; this.k = k } }
class Spread { a: Val[]; constructor(a: Val[]) { this.a = a } }
const flat = (x: Val[]) => x.flatMap(y => y instanceof Spread ? y.a : [y]);
export class Iter { nx: () => Val; constructor(nx: () => Val) { this.nx = nx } }
type Env = { v: Val[]; up: Env | null };
export class Fn { p: Proto; env: Env | null; defs: Val[]; g: Map<string, Val>; constructor(p: Proto, env: Env | null, defs: Val[], g: Map<string, Val>) { this.p = p; this.env = env; this.defs = defs; this.g = g } }
export class Native { name: string; fn: (vm: VM, a: Val[], kw: Record<string, Val>) => Val; constructor(name: string, fn: (vm: VM, a: Val[], kw: Record<string, Val>) => Val) { this.name = name; this.fn = fn } }
export class Cls { name: string; base: Cls | null; d: Map<string, Val>; exc: boolean; constructor(name: string, base: Cls | null, d: Map<string, Val>) { this.name = name; this.base = base; this.d = d; this.exc = !!base?.exc } get(n: string): Val { for (let c: Cls | null = this; c; c = c.base) if (c.d.has(n)) return c.d.get(n); return undefined } }
export class Inst { c: Cls; d = new Map<string, Val>(); constructor(c: Cls) { this.c = c } }
export class Bound { self: Val; f: Val; constructor(self: Val, f: Val) { this.self = self; this.f = f } }
export class Mod { name: string; g: Map<string, Val>; constructor(name: string, g: Map<string, Val>) { this.name = name; this.g = g } }
/** A thing from the game world, such as a letter. Players can read it but not change it. */
export class Host { kind: string; at: Record<string, Val>; constructor(kind: string, at: Record<string, Val>) { this.kind = kind; this.at = at } }
type Frame = { p: Proto; pc: number; st: Val[]; env: Env; g: Map<string, Val>; tr: [number, number][]; self?: Inst; cls?: Cls; gen?: Gen };
class Gen { fr: Frame; done = false; busy = false; constructor(fr: Frame) { this.fr = fr } }
const DONE = Symbol('done'), YIELDED = Symbol('yield');
export class PyErr extends Error { v: Inst; line = 0; file = 'main'; constructor(v: Inst) { super(v.c.name); this.v = v } }
/** Stops the program from outside: dawn, lightning, or a stuck loop. Player code cannot catch it. */
export class Halt extends Error { why: string; constructor(why: string) { super(why); this.why = why } }

const EXC: Record<string, Cls> = {}; const root = new Cls('Exception', null, new Map()); root.exc = true; EXC.Exception = root;
for (const [n, b] of [['ValueError'], ['TypeError'], ['LookupError'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['NameError'], ['AttributeError'], ['ArithmeticError'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['RuntimeError'], ['RecursionError', 'RuntimeError'], ['NotImplementedError', 'RuntimeError'], ['StopIteration'], ['AssertionError'], ['ImportError'], ['MemoryError']]) EXC[n] = new Cls(n, b ? EXC[b] : root, new Map());
export const excClass = (n: string) => EXC[n] ||= new Cls(n, root, new Map());
export const raise = (type: string, msg: Val): never => { const i = new Inst(excClass(type)); i.d.set('args', new Tuple([msg])); throw new PyErr(i) };

export const typeName = (v: Val): string => v === null ? 'NoneType' : typeof v === 'number' ? 'int' : typeof v === 'string' ? 'str' : typeof v === 'boolean' ? 'bool' : v instanceof Flt ? 'float' : v instanceof List ? 'list' : v instanceof Tuple ? 'tuple' : v instanceof Dict ? (v.counter ? 'Counter' : v.def !== undefined ? 'defaultdict' : 'dict') : v instanceof PSet ? 'set' : v instanceof Deque ? 'deque' : v instanceof Range ? 'range' : v instanceof Fn || v instanceof Native ? 'function' : v instanceof Bound ? 'method' : v instanceof Inst ? v.c.name : v instanceof Host ? v.kind : v instanceof Cls ? 'type' : v instanceof Gen ? 'generator' : v instanceof Mod ? 'module' : v instanceof Slice ? 'slice' : v instanceof View ? 'dict_' + v.k : 'iterator';
const isNum = (v: Val) => typeof v === 'number' || typeof v === 'boolean' || v instanceof Flt;
const num = (v: Val): number => v instanceof Flt ? v.f : +v;
const int = (n: number): number => Number.isSafeInteger(n) ? (n === 0 ? 0 : n) : raise('OverflowError', 'whole numbers above 9,007,199,254,740,991 are not supported in this game');
const big = (b: bigint) => int(Number(b));
const needInt = (v: Val, what = 'a whole number'): number => typeof v === 'number' ? v : typeof v === 'boolean' ? +v : raise('TypeError', `expected ${what}, got ${typeName(v)}`);
let ids = 0; const oid = new WeakMap<object, number>();
export function key(v: Val): any {
  if (typeof v === 'number' || typeof v === 'string' || v === null) return v; if (typeof v === 'boolean') return +v; if (v instanceof Flt) return v.f;
  if (v instanceof Tuple) return '\0(' + v.a.map(x => { const k = key(x); return typeof k === 'number' ? 'n' + k : typeof k === 'string' ? 's' + k.length + ':' + k : k === null ? 'N' : 'o' + (oid.get(k) ?? (oid.set(k, ++ids), ids)) }).join(',') + ')';
  if (v instanceof List || v instanceof Dict || v instanceof PSet || v instanceof Deque) return raise('TypeError', `unhashable type: '${typeName(v)}'`);
  if (v instanceof Inst && v.c.get('__eq__') !== undefined) return raise('TypeError', 'objects with their own __eq__ cannot be dict keys in this game');
  return v;
}
export const dget = (d: Dict, k: Val) => d.m.get(key(k))?.[1];
export const dset = (d: Dict, k: Val, v: Val) => { const kk = key(k), e = d.m.get(kk); if (e) e[1] = v; else d.m.set(kk, [k, v]) };
const mkset = (it: Iterable<Val>) => { const s = new PSet(); for (const x of it) { const k = key(x); if (!s.m.has(k)) s.m.set(k, x) } return s };
export function fstr(f: number): string {
  if (f === Infinity) return 'inf'; if (f === -Infinity) return '-inf'; if (f !== f) return 'nan'; if (Object.is(f, -0)) return '-0.0';
  const a = Math.abs(f); if (a && (a >= 1e16 || a < 1e-4)) return f.toExponential().replace(/e([+-])(\d)$/, 'e$10$2'); const s = String(f); return /\./.test(s) ? s : s + '.0';
}
const HOSTILE = 1_000_000, BIGLIST = 3_000_000;

export class VM {
  now = 0; steps = 0; idle = 0; line = 1; file = 'main'; fr: Frame[] = []; done = false; out: string[] = [];
  g = new Map<string, Val>(); mods = new Map<string, Mod>(); src: Record<string, string>; natives: Record<string, Val>; locked: Record<string, string> = {};
  heat = new Map<number, number>(); limit = Infinity; onLimit: () => never = () => { throw new Halt('dawn') }; outLines = 0; rnd: () => number = () => 0; private depth = 0;
  constructor(src: string, natives: Record<string, Val> = {}, lib: Record<string, string> = {}, driver = '') {
    this.natives = natives; this.src = lib; const p = compile(src);
    if (driver) { const d = compile(driver, 'driver'); this.fr.push(this.frame(d, this.g)) } // the driver runs after the player's file
    this.fr.push(this.frame(p, this.g));
  }
  private frame(p: Proto, g: Map<string, Val>, env: Env = { v: [], up: null }): Frame { return { p, pc: 0, st: [], env, g, tr: [] } }
  /** Time passes but no work is done, so no line is blamed for it. */
  sleep(n: number) { this.now += n; this.idle = 0; if (this.now > this.limit) this.onLimit() }
  /** Work done inside lib.py or a module counts against the line of the main file that called it. */
  private mainLine() { if (this.file === 'main') return this.line; for (let i = this.fr.length - 1; i >= 0; i--) { const f = this.fr[i]; if (f.p.file === 'main') return f.p.lines[f.pc - 1] } return 0 }
  charge(n: number) { if (!n) return; this.now += n; this.idle = 0; const l = this.mainLine(); if (l) this.heat.set(l, (this.heat.get(l) || 0) + n); if (this.now > this.limit) this.onLimit() }

  /** Run until game time reaches `until` or about `max` steps were used. */
  run(until = Infinity, max = Infinity): 'time' | 'steps' | 'done' {
    if (this.done) return 'done'; const end = this.steps + max;
    for (; ;) { const r = this.exec(0, until, end); if (r === 'done') { this.done = true; return r } return r as any }
  }
  call(f: Val, a: Val[], kw: Record<string, Val> = {}): Val {
    if (f instanceof Native) return f.fn(this, a, kw);
    const b = this.fr.length, r = this.enter(f, a, kw); if (this.fr.length === b) return r;
    const l = this.line, fl = this.file; this.nest(); try { return this.exec(b, Infinity, Infinity) } finally { this.depth--; this.fr.length = b; this.line = l; this.file = fl }
  }
  private nest() { if (++this.depth > 200) { this.depth--; raise('RecursionError', 'functions are calling each other too deeply') } }
  /** Either returns a value at once (natives) or pushes a frame. */
  private enter(f: Val, a: Val[], kw: Record<string, Val>): Val {
    if (f instanceof Fn) {
      const p = f.p, v: Val[] = new Array(p.names.length); const np = p.np;
      if (a.length > np && !p.star) raise('TypeError', `${p.name}() takes ${np} argument${np === 1 ? '' : 's'} but ${a.length} were given`);
      for (let i = 0; i < np; i++) if (i < a.length) v[i] = a[i];
      if (p.star) v[np] = new Tuple(a.slice(np));
      for (const k in kw) { const i = p.names.indexOf(k); if (i < 0 || i >= np) raise('TypeError', `${p.name}() has no argument called '${k}'`); if (v[i] !== undefined) raise('TypeError', `${p.name}() got '${k}' twice`); v[i] = kw[k] }
      for (let i = 0; i < np; i++) if (v[i] === undefined) { const d = i - (np - f.defs.length); if (d < 0) raise('TypeError', `${p.name}() is missing the argument '${p.names[i]}'`); v[i] = f.defs[d] }
      const fr = this.frame(p, f.g, { v, up: f.env });
      if (p.gen) return new Gen(fr);
      if (this.fr.length >= 1000) raise('RecursionError', 'maximum recursion depth exceeded'); this.fr.push(fr); return undefined;
    }
    if (f instanceof Native) return f.fn(this, a, kw);
    if (f instanceof Bound) return this.enter(f.f, [f.self, ...a], kw);
    if (f instanceof Cls) { const o = new Inst(f), init = f.get('__init__'); if (f.exc) o.d.set('args', new Tuple(a)); if (init !== undefined) { const b = this.fr.length; this.enter(init, [o, ...a], kw); if (this.fr.length > b) { this.fr[b].self = o; return undefined } } else if (a.length && !f.exc) raise('TypeError', `${f.name}() takes no arguments`); return o }
    if (f instanceof Inst && f.c.get('__call__') !== undefined) return this.enter(f.c.get('__call__'), [f, ...a], kw);
    return raise('TypeError', `'${typeName(f)}' object is not callable`);
  }
  private resume(g: Gen): Val {
    if (g.done) return DONE; if (g.busy) raise('ValueError', 'generator already executing'); const b = this.fr.length; this.fr.push(g.fr); g.busy = true; this.nest();
    const l = this.line, fl = this.file;
    try { const r = this.exec(b, Infinity, Infinity, true); if (r === YIELDED) return g.fr.st.pop(); g.done = true; return DONE } catch (e) { g.done = true; throw e } finally { g.busy = false; this.depth--; this.fr.length = b; this.line = l; this.file = fl }
  }

  private exec(base: number, until: number, maxSteps: number, gen = false): Val {
    const nested = base > 0 || gen;
    outer: for (; ;) {
      let f = this.fr[this.fr.length - 1];
      try {
        let { ops, args, lines } = f.p, st = f.st, v = f.env.v; this.file = f.p.file;
        for (; ;) {
          if (!nested && (this.now >= until || this.steps >= maxSteps)) return this.now >= until ? 'time' : 'steps';
          this.steps++; if (++this.idle > 4_000_000) throw new Halt('stuck');
          const pc = f.pc++, a = args[pc]; this.line = lines[pc];
          switch (ops[pc]) {
            case O.CONST: st.push(a); break;
            case O.FLT: st.push(new Flt(a)); break;
            case O.LOADL: { const x = v[a]; if (x === undefined) raise('NameError', `the variable '${f.p.names[a]}' is used before it gets a value`); st.push(x); break }
            case O.LOADU: { let e = f.env; for (let i = a[0]; i > 0; i--) e = e.up!; const x = e.v[a[1]]; if (x === undefined) raise('NameError', 'an outer variable is used before it gets a value'); st.push(x); break }
            case O.LOADG: { let x = f.g.get(a); if (x === undefined) { x = this.natives[a]; if (x === undefined || !Object.hasOwn(this.natives, a)) { x = Object.hasOwn(BUILTINS, a) ? BUILTINS[a] : Object.hasOwn(EXC, a) ? EXC[a] : undefined } } if (x === undefined) raise('NameError', `name '${a}' is not defined${this.near(a, f.g)}`); st.push(x); break }
            case O.STOREL: v[a] = st.pop(); break;
            case O.STOREU: { let e = f.env; for (let i = a[0]; i > 0; i--) e = e.up!; e.v[a[1]] = st.pop(); break }
            case O.STOREG: f.g.set(a, st.pop()); break;
            case O.POP: st.pop(); break;
            case O.DUP: st.push(st[st.length - 1]); break;
            case O.DUP2: st.push(st[st.length - 2], st[st.length - 1]); break;
            case O.ROT2: { const y = st.pop(), x = st.pop(); st.push(y, x); break }
            case O.ROT3: { const z = st.pop(), y = st.pop(), x = st.pop(); st.push(z, x, y); break }
            case O.BIN: { const y = st.pop(), x = st.pop(); st.push(this.bin(a, x, y)); break }
            case O.AUG: { const y = st.pop(), x = st.pop(); if (a === '+' && x instanceof List) { const n = this.list(y); if (x.a.length + n.length > BIGLIST) raise('MemoryError', 'that list is too big'); for (const q of n) x.a.push(q); if (y instanceof List) this.charge(n.length); st.push(x) } else if (x instanceof PSet && '|&-^'.includes(a)) { x.m = (this.bin(a, x, y) as PSet).m; st.push(x) } else st.push(this.bin(a, x, y)); break }
            case O.CMP: { const y = st.pop(), x = st.pop(); st.push(typeof x === 'number' && typeof y === 'number' && a.length < 3 && a[0] !== 'i' ? (a === '<' ? x < y : a === '>' ? x > y : a === '<=' ? x <= y : a === '>=' ? x >= y : a === '==' ? x === y : x !== y) : this.cmp(a, x, y)); break }
            case O.NOT: st.push(!this.truth(st.pop())); break;
            case O.UN: { const x = st.pop(); if (!isNum(x)) { raise('TypeError', `bad operand for unary ${a}: '${typeName(x)}'`) } st.push(x instanceof Flt ? (a === '-' ? new Flt(-x.f) : a === '+' ? x : raise('TypeError', "bad operand for unary ~: 'float'")) : int(a === '-' ? -x : a === '+' ? +x : -x - 1)); break }
            case O.JMP: f.pc = a; break;
            case O.JF: if (!this.truth(st.pop())) f.pc = a; break;
            case O.JFK: if (!this.truth(st[st.length - 1])) f.pc = a; else st.pop(); break;
            case O.JTK: if (this.truth(st[st.length - 1])) f.pc = a; else st.pop(); break;
            case O.ATTR: st.push(this.attr(st.pop(), a)); break;
            case O.SETATTR: { const o = st.pop(), x = st.pop(); if (o instanceof Inst || o instanceof Cls) o.d.set(a, x); else raise('AttributeError', o instanceof Host ? `you can read a ${o.kind}, but not change it` : `'${typeName(o)}' object has no attribute '${a}'`); break }
            case O.DELATTR: { const o = st.pop(); if (!(o instanceof Inst) || !o.d.delete(a)) raise('AttributeError', a); break }
            case O.INDEX: { const i = st.pop(); st.push(this.index(st.pop(), i)); break }
            case O.SETINDEX: { const i = st.pop(), o = st.pop(); this.setIndex(o, i, st.pop()); break }
            case O.DELINDEX: { const i = st.pop(), o = st.pop(); if (o instanceof Dict) { this.charge(1); if (!o.m.delete(key(i))) raise('KeyError', i) } else if (o instanceof List && i instanceof Slice) { const [lo, hi, s] = this.slice(i, o.a.length); if (s !== 1) raise('ValueError', 'deleting with a step is not supported here'); this.charge(1 + Math.ceil((o.a.length - lo) / 32)); o.a.splice(lo, Math.max(0, hi - lo)) } else if (o instanceof List) M.list.pop(this, o, [i], {}); else raise('TypeError', `cannot delete items from '${typeName(o)}'`); break }
            case O.SLICE: { const s = st.pop(), h = st.pop(); st.push(new Slice(st.pop(), h, s)); break }
            case O.SPREAD: st.push(new Spread(this.list(st.pop()))); break;
            case O.CALL: case O.CALLM: {
              const kwn: string[] = a[1]; let kw: Record<string, Val> = {}; if (kwn.length) { const kv = st.splice(st.length - kwn.length); kw = {}; kwn.forEach((k, i) => kw[k] = kv[i]) }
              let av = a[0] ? st.splice(st.length - a[0]) : []; if (a[2]) av = flat(av);
              let r: Val; const o = st.pop();
              if (ops[pc] === O.CALLM) { const t = tableOf(o), m = t && Object.hasOwn(t, a[3]) ? t[a[3]] : undefined; r = m ? m(this, o, av, kw) : this.enter(this.attr(o, a[3]), av, kw) } else r = this.enter(o, av, kw);
              if (r === undefined) { if (this.fr[this.fr.length - 1] === f) { st.push(null); break } continue outer } st.push(r); break;
            }
            case O.RET: {
              let r = st.pop(); this.fr.pop(); if (f.self) r = f.self;
              if (f.cls) { const c = f.cls; f.p.names.forEach((n, i) => { if (v[i] !== undefined) c.d.set(n, v[i]) }); r = c }
              if (this.fr.length === base) return base === 0 && !gen ? 'done' : gen ? DONE : r;
              this.file = this.fr[this.fr.length - 1].p.file; const up = this.fr[this.fr.length - 1]; if (f.p.name !== '<main>') up.st.push(r); else if (f.p.file !== 'main' && f.p.file !== 'driver') up.st.push(this.mods.get(f.p.file)); continue outer;
            }
            case O.YIELD: { const x = st.pop(); st.push(null, x); this.fr.pop(); return YIELDED }
            case O.ITER: st.push(this.iter(st.pop())); break;
            case O.NEXT: { const x = (st[st.length - 1] as Iter).nx(); if (x === DONE) { st.pop(); f.pc = a } else st.push(x); break }
            case O.LIST: case O.TUPLE: case O.SET: { let x = a[0] ? st.splice(st.length - a[0]) : []; if (a[1]) x = flat(x); st.push(ops[pc] === O.LIST ? new List(x) : ops[pc] === O.TUPLE ? new Tuple(x) : mkset(x)); break }
            case O.DICT: { const x = a ? st.splice(st.length - a) : [], d = new Dict(); for (let i = 0; i < x.length; i += 2) dset(d, x[i], x[i + 1]); st.push(d); break }
            case O.COMP: { const g = this.iter(st.pop()), x: Val[] = []; for (let y; (y = g.nx()) !== DONE;) { x.push(y); if (x.length > BIGLIST) raise('MemoryError', 'that list is too big') } if (a === 'List') st.push(new List(x)); else if (a === 'Set') st.push(mkset(x)); else { const d = new Dict(); for (const t of x) dset(d, t.a[0], t.a[1]); st.push(d) } break }
            case O.FSTR: { const x = a ? st.splice(st.length - a) : []; st.push(this.cap(x.join(''))); break }
            case O.FMT: { const s = a[1] ? st.pop() : ''; let x = st.pop(); if (a[0] === 'r') x = this.repr(x); else if (a[0] === 's') x = this.str(x); st.push(this.format(x, s)); break }
            case O.UNPACK: { const [n, star] = a, x = this.list(st.pop()); if (star < 0) { if (x.length !== n) raise('ValueError', x.length > n ? `too many values to unpack (expected ${n})` : `not enough values to unpack (expected ${n}, got ${x.length})`); for (let i = n - 1; i >= 0; i--) st.push(x[i]) } else { if (x.length < n - 1) raise('ValueError', 'not enough values to unpack'); const after = n - 1 - star, mid = x.slice(star, x.length - after); const all = [...x.slice(0, star), new List(mid), ...x.slice(x.length - after)]; for (let i = n - 1; i >= 0; i--) st.push(all[i]) } break }
            case O.FUNC: st.push(new Fn(a[0], f.p.name === '<main>' ? null : f.env, a[1] ? st.splice(st.length - a[1]) : [], f.g)); break;
            case O.CLASS: { const b = st.pop(); if (b !== null && !(b instanceof Cls)) raise('TypeError', 'a class can only extend another class here'); const fr = this.frame(a, f.g, { v: [], up: f.p.name === '<main>' ? null : f.env }); fr.cls = new Cls(a.name, b, new Map()); this.fr.push(fr); continue outer }
            case O.TRY: f.tr.push([a, st.length]); break;
            case O.ENDTRY: f.tr.pop(); break;
            case O.RAISE: { let x = a ? st.pop() : raise('RuntimeError', 'nothing to raise again; use "except X as e" and "raise e"'); if (x instanceof Cls) x = this.call(x, []); if (!(x instanceof Inst) || !x.c.exc) raise('TypeError', 'you can only raise exceptions'); throw new PyErr(x) }
            case O.MATCH: { const c = st.pop(), e = st.pop() as Inst; st.push((c instanceof Tuple ? c.a : [c]).some((k: Cls) => { for (let x: Cls | null = e.c; x; x = x.base) if (x === k) return true; return false })); break }
            case O.IMPORT: { const m = this.module(a); if (m) { st.push(m); break } continue outer }
            case O.FROM: { if (a === null) { for (const [k, x] of (st.pop() as Mod).g) if (k[0] !== '_') f.g.set(k, x); break } const m = st.pop() as Mod, x = m.g.get(a); if (x === undefined) raise('ImportError', `cannot import '${a}' from '${m.name}'`); st.push(x); break }
            case O.DEL: if (typeof a === 'string') { if (!f.g.delete(a)) raise('NameError', `name '${a}' is not defined`) } else { let e = f.env; for (let i = a[0]; i > 0; i--) e = e.up!; e.v[a[1]] = undefined } break;
            default: throw new Error('bad op ' + ops[pc]);
          }
        }
      } catch (e: any) {
        if (e instanceof RangeError && /call stack/i.test(e.message)) { try { raise('RecursionError', 'maximum recursion depth exceeded') } catch (x) { e = x } }
        if (!(e instanceof PyErr)) throw e; if (!e.line) { e.line = this.line; e.file = this.file }
        for (; ;) { const t = this.fr[this.fr.length - 1]; if (!t || this.fr.length <= base) throw e; const h = t.tr.pop(); if (h) { t.pc = h[0]; t.st.length = h[1]; t.st.push(e.v); break } this.fr.pop() }
      }
    }
  }
  near(n: string, g: Map<string, Val>) { const all = [...g.keys(), ...Object.keys(this.natives), ...Object.keys(BUILTINS)]; const d = (a: string, b: string) => { const m = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length] }; const c = all.filter(x => Math.abs(x.length - n.length) < 3 && d(x, n) <= (n.length > 4 ? 2 : 1)).sort((x, y) => d(x, n) - d(y, n))[0]; return c ? `. Did you mean '${c}'?` : '' }
  module(n: string): Mod | null {
    if (this.locked[n]) raise('ImportError', this.locked[n]); const m = this.mods.get(n); if (m) return m;
    if (NATIVE_MODS[n]) { const x = new Mod(n, new Map(Object.entries(NATIVE_MODS[n]))); this.mods.set(n, x); return x }
    const s = this.src[n] ?? PY_MODS[n]; if (s === undefined) raise('ImportError', `there is no module called '${n}' in this game`);
    const x = new Mod(n, new Map()); this.mods.set(n, x); this.fr.push(this.frame(compile(s, n), x.g)); return null;
  }
  truth(v: Val): boolean { if (typeof v === 'boolean') return v; if (v === null) return false; if (typeof v === 'number') return v !== 0; if (typeof v === 'string') return v !== ''; if (v instanceof Flt) return v.f !== 0; if (v instanceof List || v instanceof Tuple || v instanceof Deque) return v.a.length > 0; if (v instanceof Dict || v instanceof PSet) return v.m.size > 0; if (v instanceof Range) return v.n > 0; if (v instanceof Inst) { for (const n of ['__bool__', '__len__']) { const m = v.c.get(n); if (m !== undefined) return this.truth(this.call(m, [v])) } } return true }
  cap(s: string) { return s.length > HOSTILE ? raise('MemoryError', 'that text is too long') : s }
  private dunder(n: string, x: Val, y: Val): Val { if (x instanceof Inst) { const m = x.c.get(n); if (m !== undefined) return this.call(m, [x, y]) } return undefined }
  bin(op: string, x: Val, y: Val): Val {
    if (isNum(x) && isNum(y)) {
      const a = num(x), b = num(y), fl = x instanceof Flt || y instanceof Flt;
      if ((op === '/' || op === '//' || op === '%') && b === 0) raise('ZeroDivisionError', op === '%' ? 'modulo by zero' : 'division by zero');
      switch (op) {
        case '+': return fl ? new Flt(a + b) : int(a + b); case '-': return fl ? new Flt(a - b) : int(a - b); case '*': return fl ? new Flt(a * b) : int(a * b);
        case '/': return new Flt(a / b); case '//': return fl ? new Flt(Math.floor(a / b)) : int((a - (((a % b) + b) % b)) / b); case '%': { const r = a % b, m = r !== 0 && (r < 0) !== (b < 0) ? r + b : r; return fl ? new Flt(m) : int(m) }
        case '**': if (!fl && b >= 0) { const r = a ** b; return Number.isSafeInteger(r) ? int(r) : int(NaN) } if (a === 0 && b < 0) raise('ZeroDivisionError', 'zero cannot be raised to a negative power'); return new Flt(a ** b);
      }
      if (fl) raise('TypeError', `unsupported operand types for ${op}: 'float'`);
      if ((op === '<<' || op === '>>') && b < 0) raise('ValueError', 'negative shift count');
      if (typeof x === 'boolean' && typeof y === 'boolean' && '&|^'.includes(op)) return op === '&' ? x && y : op === '|' ? x || y : x !== y;
      const A = BigInt(a), B = BigInt(op === '<<' && b > 60 && a ? 60 : b);
      return big(op === '&' ? A & B : op === '|' ? A | B : op === '^' ? A ^ B : op === '<<' ? A << B : A >> B);
    }
    if (op === '+') {
      if (typeof x === 'string' && typeof y === 'string') return this.cap(x + y);
      if (x instanceof List && y instanceof List) { this.charge(x.a.length + y.a.length); if (x.a.length + y.a.length > BIGLIST) raise('MemoryError', 'that list is too big'); return new List(x.a.concat(y.a)) }
      if (x instanceof Tuple && y instanceof Tuple) return new Tuple(x.a.concat(y.a));
    }
    if (op === '*') {
      if (typeof x === 'number' && !isNum(y)) [x, y] = [y, x];
      if (typeof y === 'number' || typeof y === 'boolean') { const n = Math.max(0, +y); if (typeof x === 'string') { if (x.length * n > HOSTILE) this.cap('x'.repeat(HOSTILE + 1)); return x.repeat(n) } if (x instanceof List || x instanceof Tuple) { if (x.a.length * n > BIGLIST) raise('MemoryError', 'that list is too big'); const r: Val[] = []; for (let i = 0; i < n; i++) for (const q of x.a) r.push(q); this.charge(Math.ceil(r.length / 32)); return x instanceof List ? new List(r) : new Tuple(r) } }
    }
    if (x instanceof PSet && y instanceof PSet) { const r = new PSet(); this.charge(op === '&' ? Math.min(x.m.size, y.m.size) : x.m.size + (op === '|' || op === '^' ? y.m.size : 0)); if (op === '|') { r.m = new Map(x.m); for (const [k, q] of y.m) if (!r.m.has(k)) r.m.set(k, q); return r } if (op === '&' || op === '-') { for (const [k, q] of x.m) if (y.m.has(k) === (op === '&')) r.m.set(k, q); return r } if (op === '^') { for (const [k, q] of x.m) if (!y.m.has(k)) r.m.set(k, q); for (const [k, q] of y.m) if (!x.m.has(k)) r.m.set(k, q); return r } }
    const dn: any = { '+': '__add__', '-': '__sub__', '*': '__mul__', '/': '__truediv__', '//': '__floordiv__', '%': '__mod__' }; const r = dn[op] && this.dunder(dn[op], x, y); if (r !== undefined) return r;
    if (op === '%' && typeof x === 'string') raise('TypeError', 'old "%" text formatting is not supported here; use an f-string');
    if (op === '+' && (typeof x === 'string' || typeof y === 'string')) raise('TypeError', `can only join str with str, not '${typeName(typeof x === 'string' ? y : x)}'. Use str(...) or an f-string`);
    return raise('TypeError', `unsupported operand types for ${op}: '${typeName(x)}' and '${typeName(y)}'`);
  }
  eq(x: Val, y: Val): boolean {
    if (x === y) return true; if (isNum(x) && isNum(y)) return num(x) === num(y);
    if ((x instanceof List && y instanceof List) || (x instanceof Tuple && y instanceof Tuple) || (x instanceof Deque && y instanceof Deque)) return x.a.length === y.a.length && x.a.every((v: Val, i: number) => this.eq(v, y.a[i]));
    if (x instanceof Dict && y instanceof Dict) { if (x.m.size !== y.m.size) return false; for (const [k, e] of x.m) { const o = y.m.get(k); if (!o || !this.eq(e[1], o[1])) return false } return true }
    if (x instanceof PSet && y instanceof PSet) { if (x.m.size !== y.m.size) return false; for (const k of x.m.keys()) if (!y.m.has(k)) return false; return true }
    if (x instanceof Range && y instanceof Range) return x.n === y.n && (!x.n || (x.s === y.s && (x.n === 1 || x.st === y.st)));
    const r = this.dunder('__eq__', x, y); return r === undefined ? false : this.truth(r);
  }
  lt(x: Val, y: Val): boolean {
    if (isNum(x) && isNum(y)) return num(x) < num(y); if (typeof x === 'string' && typeof y === 'string') return x < y;
    if ((x instanceof List && y instanceof List) || (x instanceof Tuple && y instanceof Tuple)) { const n = Math.min(x.a.length, y.a.length); for (let i = 0; i < n; i++) if (!this.eq(x.a[i], y.a[i])) return this.lt(x.a[i], y.a[i]); return x.a.length < y.a.length }
    if (x instanceof PSet && y instanceof PSet) { if (x.m.size >= y.m.size) return false; for (const k of x.m.keys()) if (!y.m.has(k)) return false; return true }
    let r = this.dunder('__lt__', x, y); if (r === undefined) r = this.dunder('__gt__', y, x); if (r !== undefined) return this.truth(r);
    return raise('TypeError', `'<' not supported between instances of '${typeName(x)}' and '${typeName(y)}'`);
  }
  cmp(op: string, x: Val, y: Val): Val {
    switch (op) {
      case '==': return this.eq(x, y); case '!=': return !this.eq(x, y); case '<': return this.lt(x, y); case '>': return this.lt(y, x);
      case '<=': { const r = this.dunder('__le__', x, y); return r !== undefined ? this.truth(r) : this.lt(x, y) || this.eq(x, y) } case '>=': { const r = this.dunder('__ge__', x, y); return r !== undefined ? this.truth(r) : this.lt(y, x) || this.eq(x, y) }
      case 'is': return x === y; case 'is not': return x !== y; case 'in': return this.has(y, x); case 'not in': return !this.has(y, x);
    }
  }
  has(c: Val, x: Val): boolean {
    if (typeof c === 'string') return typeof x === 'string' ? c.includes(x) : raise('TypeError', "'in <string>' needs a string on the left");
    if (c instanceof Dict || c instanceof PSet) { this.charge(1); return c.m.has(key(x)) }
    if (c instanceof List || c instanceof Tuple || c instanceof Deque) { let i = 0; for (; i < c.a.length; i++) if (this.eq(c.a[i], x)) { this.charge(i + 1); return true } this.charge(i); return false }
    if (c instanceof Range) { const n = num(x); return isNum(x) && Number.isInteger(n) && c.n > 0 && (c.st > 0 ? n >= c.s && n < c.e : n <= c.s && n > c.e) && (n - c.s) % c.st === 0 }
    if (c instanceof View && c.k === 'keys') return this.has(c.d, x);
    const r = this.dunder('__contains__', c, x); if (r !== undefined) return this.truth(r); return this.list(c).some(q => this.eq(q, x));
  }
  attr(o: Val, n: string): Val {
    if (o instanceof Inst) { if (o.d.has(n)) return o.d.get(n); const m = o.c.get(n); if (m !== undefined) return m instanceof Fn || m instanceof Native ? new Bound(o, m) : m }
    else if (o instanceof Host) { if (Object.hasOwn(o.at, n)) return o.at[n]; raise('AttributeError', `a ${o.kind} has no '${n}'. It has: ${Object.keys(o.at).join(', ')}`) }
    else if (o instanceof Mod) { const x = o.g.get(n); if (x !== undefined) return x }
    else if (o instanceof Cls) { const m = o.get(n); if (m !== undefined) return m; if (n === '__name__') return o.name }
    else { const t = tableOf(o); if (t && Object.hasOwn(t, n)) return new Native(n, (vm, a, k) => t[n](vm, o, a, k)); if (o instanceof Fn && n === '__name__') return o.p.name }
    return raise('AttributeError', `'${typeName(o)}' object has no attribute '${n}'`);
  }
  private slice(s: Slice, n: number): [number, number, number] { const st = s.st === null ? 1 : needInt(s.st); if (!st) raise('ValueError', 'slice step cannot be zero'); const f = (v: Val, d: number) => { if (v === null) return d; let i = needInt(v); if (i < 0) i += n; return st > 0 ? Math.min(Math.max(i, 0), n) : Math.min(Math.max(i, -1), n - 1) }; return [f(s.lo, st > 0 ? 0 : n - 1), f(s.hi, st > 0 ? n : -1), st] }
  private at(i: Val, n: number, t: string): number { let k = needInt(i, `a whole number as the ${t} position`); if (k < 0) k += n; if (k < 0 || k >= n) raise('IndexError', `${t} index out of range`); return k }
  index(o: Val, i: Val): Val {
    if (o instanceof List && typeof i === 'number') { this.charge(1); const k = i < 0 ? i + o.a.length : i; if (k < 0 || k >= o.a.length) raise('IndexError', 'list index out of range'); return o.a[k] }
    if (o instanceof Dict) { this.charge(1); const e = o.m.get(key(i)); if (e) return e[1]; if (o.counter) return 0; if (o.def != null) { const v = this.call(o.def, []); dset(o, i, v); return v } return raise('KeyError', i) }
    if (o instanceof List || o instanceof Tuple || typeof o === 'string' || o instanceof Range) {
      const n = o instanceof Range ? o.n : typeof o === 'string' ? o.length : o.a.length;
      if (i instanceof Slice) { const [lo, hi, st] = this.slice(i, n); if (o instanceof Range) return new Range(o.s + lo * o.st, o.s + hi * o.st, o.st * st); const src: any = typeof o === 'string' ? o : o.a, r: Val[] = []; if (st === 1 && typeof o === 'string') return o.slice(lo, Math.max(lo, hi)); for (let k = lo; st > 0 ? k < hi : k > hi; k += st) r.push(src[k]); if (o instanceof List) this.charge(r.length); return typeof o === 'string' ? r.join('') : o instanceof List ? new List(r) : new Tuple(r) }
      const k = this.at(i, n, typeName(o)); if (o instanceof List) this.charge(1); return o instanceof Range ? o.s + k * o.st : typeof o === 'string' ? o[k] : o.a[k];
    }
    if (o instanceof Deque) { const k = this.at(i, o.a.length, 'deque'); this.charge(1 + Math.floor(Math.min(k, o.a.length - 1 - k) / 32)); return o.a[k] }
    const r = this.dunder('__getitem__', o, i); if (r !== undefined) return r; return raise('TypeError', `'${typeName(o)}' object cannot be indexed with [ ]`);
  }
  setIndex(o: Val, i: Val, x: Val) {
    if (o instanceof List && i instanceof Slice) { const [lo, hi, st] = this.slice(i, o.a.length); if (st !== 1) raise('ValueError', 'assigning with a step is not supported here'); const n = this.list(x); this.charge(n.length + 1); o.a = [...o.a.slice(0, lo), ...n, ...o.a.slice(Math.max(lo, hi))]; return }
    if (o instanceof List || o instanceof Deque) { const k = this.at(i, o.a.length, 'list assignment'); this.charge(1); o.a[k] = x; return }
    if (o instanceof Dict) { this.charge(1); dset(o, i, x); return }
    if (o instanceof Inst) { const m = o.c.get('__setitem__'); if (m !== undefined) { this.call(m, [o, i, x]); return } }
    raise('TypeError', `'${typeName(o)}' object does not support item assignment`);
  }
  iter(v: Val): Iter {
    if (v instanceof Iter) return v; let i = 0;
    if (v instanceof List || v instanceof Deque) return new Iter(() => { if (i >= v.a.length) return DONE; this.charge(1); return v.a[i++] });
    if (v instanceof Range) return new Iter(() => i < v.n ? v.s + v.st * i++ : DONE);
    if (v instanceof Tuple) return new Iter(() => i < v.a.length ? v.a[i++] : DONE);
    if (typeof v === 'string') return new Iter(() => i < v.length ? v[i++] : DONE);
    if (v instanceof Gen) return new Iter(() => this.resume(v));
    if (v instanceof Dict || v instanceof PSet || v instanceof View) { const m: Map<any, any> = v instanceof View ? v.d.m : v.m, n = m.size, it = m.values(), kind = v instanceof View ? v.k : v instanceof Dict ? 'keys' : 'set'; return new Iter(() => { if (m.size !== n) raise('RuntimeError', `${kind === 'set' ? 'set' : 'dictionary'} changed size during iteration`); const r = it.next(); if (r.done) return DONE; this.charge(1); const e = r.value; return kind === 'set' ? e : kind === 'keys' ? e[0] : kind === 'values' ? e[1] : new Tuple([e[0], e[1]]) }) }
    if (v instanceof Inst) { const m = v.c.get('__iter__'); if (m !== undefined) { const it = this.call(m, [v]); if (!(it instanceof Inst)) return this.iter(it); const nx = it.c.get('__next__'); if (nx !== undefined) return new Iter(() => { try { return this.call(nx, [it]) } catch (e) { if (e instanceof PyErr && e.v.c.name === 'StopIteration') return DONE; throw e } }) } }
    return raise('TypeError', `'${typeName(v)}' object is not iterable`);
  }
  list(v: Val): Val[] { if (v instanceof Tuple) return v.a.slice(); const it = this.iter(v), r: Val[] = []; for (let x; (x = it.nx()) !== DONE;) { r.push(x); if (r.length > BIGLIST) raise('MemoryError', 'that list is too big') } return r }
  sort(a: Val[], kw: Record<string, Val>): Val[] {
    const f = kw.key ?? null, rev = kw.reverse !== undefined && this.truth(kw.reverse), n = a.length; this.charge(n * Math.ceil(Math.log2(Math.max(2, n))));
    const d = a.map(v => [f === null ? v : this.call(f, [v]), v]); d.sort((x, y) => this.lt(x[0], y[0]) ? (rev ? 1 : -1) : this.lt(y[0], x[0]) ? (rev ? -1 : 1) : 0); return d.map(x => x[1]);
  }
  str(v: Val): string { if (typeof v === 'string') return v; if (v instanceof Inst) { const m = v.c.get('__str__'); if (m !== undefined) return this.call(m, [v]); if (v.c.exc) { const a = v.d.get('args').a; return a.length === 0 ? '' : a.length === 1 ? (v.c.name === 'KeyError' ? this.repr(a[0]) : this.str(a[0])) : this.repr(new Tuple(a)) } } return this.repr(v) }
  repr(v: Val, d = 0): string {
    if (d > 20) return '...'; const r = (x: Val) => this.repr(x, d + 1);
    if (v === null) return 'None'; if (typeof v === 'boolean') return v ? 'True' : 'False'; if (typeof v === 'number') return String(v); if (v instanceof Flt) return fstr(v.f);
    if (typeof v === 'string') { const q = v.includes("'") && !v.includes('"') ? '"' : "'"; return q + v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r').replaceAll(q, '\\' + q) + q }
    if (v instanceof List) return '[' + v.a.map(r).join(', ') + ']'; if (v instanceof Tuple) return '(' + v.a.map(r).join(', ') + (v.a.length === 1 ? ',)' : ')');
    if (v instanceof Dict) { const b = '{' + [...v.m.values()].map(e => r(e[0]) + ': ' + r(e[1])).join(', ') + '}'; return v.counter ? `Counter(${v.m.size ? b : ''})` : v.def !== undefined ? `defaultdict(${v.def === null ? 'None' : `<class '${v.def.name ?? 'function'}'>`}, ${b})` : b }
    if (v instanceof PSet) return v.m.size ? '{' + [...v.m.values()].map(r).join(', ') + '}' : 'set()'; if (v instanceof Deque) return 'deque([' + v.a.map(r).join(', ') + ']' + (v.max !== null ? `, maxlen=${v.max}` : '') + ')'; if (v instanceof Range) return `range(${v.s}, ${v.e}${v.st !== 1 ? ', ' + v.st : ''})`;
    if (v instanceof Inst) { const m = v.c.get('__repr__'); if (m !== undefined) return this.call(m, [v]); if (v.c.exc) return `${v.c.name}(${v.d.get('args').a.map(r).join(', ')})`; return `<${v.c.name} object>` }
    if (v instanceof Host) return `<${v.kind} ${Object.entries(v.at).map(([k, x]) => k + '=' + r(x)).join(' ')}>`; if (v instanceof Cls) return `<class '${v.name}'>`; if (v instanceof Fn) return `<function ${v.p.name}>`; if (v instanceof View) return `dict_${v.k}([${this.list(v).map(r).join(', ')}])`; return `<${typeName(v)}>`;
  }
  format(v: Val, spec: string): string {
    if (!spec) return this.str(v); const m = /^(?:(.)?([<>^=]))?([+ ])?(0)?(\d+)?(,)?(?:\.(\d+))?([a-zA-Z%])?$/.exec(spec); if (!m) return raise('ValueError', `invalid format specifier '${spec}'`);
    let [, fill, al, sg, zero, w, comma, pr, ty] = m, s: string; const p = pr === undefined ? 6 : +pr;
    if (isNum(v) && typeof v !== 'boolean' || (typeof v === 'boolean' && ty)) {
      const n = num(v), a = Math.abs(n); if (ty === 'd' && v instanceof Flt) raise('ValueError', "format code 'd' needs a whole number, not a float");
      if (ty === 'f' || ty === '%') s = fixed(ty === '%' ? a * 100 : a, p) + (ty === '%' ? '%' : ''); else if (ty === 'e') s = a.toExponential(p).replace(/e([+-])(\d)$/, 'e$10$2'); else if (ty === 'x' || ty === 'b' || ty === 'o') s = a.toString(ty === 'x' ? 16 : ty === 'b' ? 2 : 8); else if (v instanceof Flt && pr !== undefined) s = String(+a.toPrecision(Math.max(1, p))); else s = v instanceof Flt ? fstr(a) : String(a);
      if (comma) s = s.replace(/^\d+/, x => x.replace(/\B(?=(\d{3})+$)/g, ',')); const sign = n < 0 || Object.is(n, -0) ? '-' : sg || ''; if (zero && !al) return sign + s.padStart(+(w || 0) - sign.length, '0'); s = sign + s; al ||= '>';
    } else { s = this.str(v); if (pr !== undefined) s = s.slice(0, +pr); al ||= '<' }
    const g = +(w || 0) - s.length; if (g <= 0) return s; fill ||= ' '; if (g > 10000) raise('MemoryError', 'too wide'); return al === '<' ? s + fill.repeat(g) : al === '^' ? fill.repeat(g >> 1) + s + fill.repeat(g - (g >> 1)) : fill.repeat(g) + s;
  }
  print(s: string) { if (this.outLines++ < 5000) this.out.push(s.length > 2000 ? s.slice(0, 2000) + '…' : s) }
}
// toFixed rounds on the exact binary value like CPython does.
const fixed = (n: number, p: number) => n >= 1e21 ? String(BigInt(Math.round(n))) + (p ? '.' + '0'.repeat(p) : '') : p === 0 ? String(half(n)) : n.toFixed(p);
const half = (n: number) => { const f = Math.floor(n), d = n - f; return d < .5 ? f : d > .5 ? f + 1 : f % 2 ? f + 1 : f };
type Meth = (vm: VM, o: any, a: Val[], kw: Record<string, Val>) => Val;
const S = (a: Val, w = 'text') => typeof a === 'string' ? a : raise('TypeError', `expected ${w}, got ${typeName(a)}`);
const trim = (s: string, c: Val, l: boolean, r: boolean) => { const cs = c == null ? null : S(c); const h = (x: string) => cs === null ? /\s/.test(x) : cs.includes(x); let i = 0, j = s.length; if (l) while (i < j && h(s[i])) i++; if (r) while (j > i && h(s[j - 1])) j--; return s.slice(i, j) };
export const M: Record<string, Record<string, Meth>> = {
  list: {
    append: (vm, o, [x]) => { vm.charge(1); if (o.a.length > BIGLIST) raise('MemoryError', 'that list is too big'); if (x === undefined) raise('TypeError', 'append() needs one argument'); o.a.push(x); return null },
    pop: (vm, o, [i]) => { if (!o.a.length) raise('IndexError', 'pop from empty list'); if (i === undefined) { vm.charge(1); return o.a.pop() } let k = needInt(i); if (k < 0) k += o.a.length; if (k < 0 || k >= o.a.length) raise('IndexError', 'pop index out of range'); vm.charge(1 + Math.ceil((o.a.length - 1 - k) / 32)); return o.a.splice(k, 1)[0] },
    insert: (vm, o, [i, x]) => { let k = needInt(i); if (k < 0) k = Math.max(0, k + o.a.length); k = Math.min(k, o.a.length); vm.charge(1 + Math.ceil((o.a.length - k) / 32)); o.a.splice(k, 0, x); return null },
    extend: (vm, o, [x]) => { const n = vm.list(x); for (const q of n) o.a.push(q); if (!(x instanceof List)) vm.charge(n.length); return null },
    remove: (vm, o, [x]) => { for (let i = 0; i < o.a.length; i++) if (vm.eq(o.a[i], x)) { vm.charge(i + 1 + Math.ceil((o.a.length - i) / 32)); o.a.splice(i, 1); return null } vm.charge(o.a.length); return raise('ValueError', 'list.remove(x): x not in list') },
    index: (vm, o, [x]) => { for (let i = 0; i < o.a.length; i++) if (vm.eq(o.a[i], x)) { vm.charge(i + 1); return i } vm.charge(o.a.length); return raise('ValueError', `${vm.repr(x)} is not in list`) },
    count: (vm, o, [x]) => { vm.charge(o.a.length); return o.a.filter((q: Val) => vm.eq(q, x)).length },
    sort: (vm, o, _a, kw) => { o.a = vm.sort(o.a, kw); return null }, reverse: (vm, o) => { vm.charge(o.a.length); o.a.reverse(); return null }, clear: (_v, o) => { o.a = []; return null }, copy: (vm, o) => { vm.charge(o.a.length); return new List(o.a.slice()) },
  },
  tuple: { index: (vm, o, [x]) => { const i = o.a.findIndex((q: Val) => vm.eq(q, x)); return i < 0 ? raise('ValueError', 'tuple.index(x): x not in tuple') : i }, count: (vm, o, [x]) => o.a.filter((q: Val) => vm.eq(q, x)).length },
  dict: {
    get: (vm, o, [k, d]) => { vm.charge(1); const e = o.m.get(key(k)); return e ? e[1] : d === undefined ? null : d }, keys: (_v, o) => new View(o, 'keys'), values: (_v, o) => new View(o, 'values'), items: (_v, o) => new View(o, 'items'),
    pop: (vm, o, [k, d]) => { vm.charge(1); const kk = key(k), e = o.m.get(kk); if (e) { o.m.delete(kk); return e[1] } return d === undefined ? raise('KeyError', k) : d },
    popitem: (vm, o) => { vm.charge(1); let l: any; for (l of o.m.keys()); if (!o.m.size) raise('KeyError', 'popitem(): dictionary is empty'); const e = o.m.get(l); o.m.delete(l); return new Tuple(e) },
    setdefault: (vm, o, [k, d]) => { vm.charge(1); const e = o.m.get(key(k)); if (e) return e[1]; dset(o, k, d ?? null); return d ?? null },
    update: (vm, o, [x], kw) => { if (x !== undefined) { if (o.counter) for (const q of vm.list(x)) { dset(o, q, (dget(o, q) ?? 0) + 1) } else if (x instanceof Dict) { vm.charge(x.m.size); for (const [k, v] of [...x.m.values()]) dset(o, k, v) } else for (const p of vm.list(x)) { const [k, v] = vm.list(p); dset(o, k, v) } } for (const k in kw) dset(o, k, kw[k]); return null },
    clear: (_v, o) => { o.m.clear(); return null }, copy: (vm, o) => { vm.charge(o.m.size); const d = new Dict(); d.def = o.def; d.counter = o.counter; for (const [k, v] of o.m.values()) dset(d, k, v); return d },
    most_common: (vm, o, [n]) => { if (!o.counter) raise('AttributeError', "'dict' object has no attribute 'most_common'"); const a = [...o.m.values()].sort((x: any, y: any) => num(y[1]) - num(x[1])).slice(0, n == null ? undefined : n); vm.charge(o.m.size * Math.ceil(Math.log2(Math.max(2, o.m.size)))); return new List(a.map((e: any) => new Tuple([e[0], e[1]]))) },
    move_to_end: () => raise('AttributeError', "'dict' object has no attribute 'move_to_end'. Delete the key and add it again to move it to the end"),
  },
  set: {
    add: (vm, o, [x]) => { vm.charge(1); const k = key(x); if (!o.m.has(k)) o.m.set(k, x); return null }, remove: (vm, o, [x]) => { vm.charge(1); if (!o.m.delete(key(x))) raise('KeyError', x); return null }, discard: (vm, o, [x]) => { vm.charge(1); o.m.delete(key(x)); return null },
    pop: (vm, o) => { vm.charge(1); for (const [k, v] of o.m) { o.m.delete(k); return v } return raise('KeyError', 'pop from an empty set') }, clear: (_v, o) => { o.m.clear(); return null }, copy: (vm, o) => { vm.charge(o.m.size); return mkset(o.m.values()) },
    union: (vm, o, [x]) => vm.bin('|', o, mkset(vm.list(x))), intersection: (vm, o, [x]) => vm.bin('&', o, mkset(vm.list(x))), difference: (vm, o, [x]) => vm.bin('-', o, mkset(vm.list(x))), update: (vm, o, [x]) => { for (const q of vm.list(x)) { const k = key(q); if (!o.m.has(k)) o.m.set(k, q) } return null }, issubset: (vm, o, [x]) => { const s = mkset(vm.list(x)); for (const k of o.m.keys()) if (!s.m.has(k)) return false; return true },
  },
  deque: {
    append: (vm, o, [x]) => { vm.charge(1); o.a.push(x); if (o.max !== null && o.a.length > o.max) o.a.shift(); return null }, appendleft: (vm, o, [x]) => { vm.charge(1); o.a.unshift(x); if (o.max !== null && o.a.length > o.max) o.a.pop(); return null },
    pop: (vm, o) => { vm.charge(1); return o.a.length ? o.a.pop() : raise('IndexError', 'pop from an empty deque') }, popleft: (vm, o) => { vm.charge(1); return o.a.length ? o.a.shift() : raise('IndexError', 'pop from an empty deque') },
    extend: (vm, o, [x]) => { for (const q of vm.list(x)) M.deque.append(vm, o, [q], {}); return null }, clear: (_v, o) => { o.a = []; return null }, remove: (vm, o, a, k) => M.list.remove(vm, o, a, k), rotate: (vm, o, [n]) => { let k = n === undefined ? 1 : needInt(n); const l = o.a.length; if (l) { k = ((k % l) + l) % l; vm.charge(Math.min(k, l - k)); o.a = [...o.a.slice(l - k), ...o.a.slice(0, l - k)] } return null },
  },
  str: {
    split: (_v, s, [c, n]) => { if (c == null) { const t = s.trim(); return new List(t ? t.split(/\s+/) : []) } if (S(c) === '') raise('ValueError', 'empty separator'); const p = s.split(c); if (n !== undefined && n >= 0 && p.length > n + 1) return new List([...p.slice(0, n), p.slice(n).join(c)]); return new List(p) }, join: (vm, s, [x]) => { const a = vm.list(x); a.forEach((q, i) => { if (typeof q !== 'string') raise('TypeError', `sequence item ${i}: expected str instance, ${typeName(q)} found`) }); return vm.cap(a.join(s)) },
    strip: (_v, s, [c]) => trim(s, c, true, true), lstrip: (_v, s, [c]) => trim(s, c, true, false), rstrip: (_v, s, [c]) => trim(s, c, false, true), lower: (_v, s) => s.toLowerCase(), upper: (_v, s) => s.toUpperCase(), title: (_v, s) => s.toLowerCase().replace(/[a-z]+/g, (w: string) => w[0].toUpperCase() + w.slice(1)), capitalize: (_v, s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(), swapcase: (_v, s) => [...s].map(c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()).join(''),
    startswith: (_v, s, [p]) => p instanceof Tuple ? p.a.some(q => s.startsWith(S(q))) : s.startsWith(S(p)), endswith: (_v, s, [p]) => p instanceof Tuple ? p.a.some(q => s.endsWith(S(q))) : s.endsWith(S(p)), replace: (vm, s, [a, b]) => vm.cap(s.replaceAll(S(a), () => S(b))), find: (_v, s, [a, b]) => s.indexOf(S(a), b === undefined ? 0 : needInt(b)), rfind: (_v, s, [a]) => s.lastIndexOf(S(a)), index: (_v, s, [a]) => { const i = s.indexOf(S(a)); return i < 0 ? raise('ValueError', 'substring not found') : i }, count: (_v, s, [a]) => S(a) === '' ? s.length + 1 : s.split(a).length - 1,
    isdigit: (_v, s) => /^\d+$/.test(s), isalpha: (_v, s) => /^\p{L}+$/u.test(s), isalnum: (_v, s) => /^[\p{L}\p{N}]+$/u.test(s), isspace: (_v, s) => /^\s+$/.test(s), isupper: (_v, s) => /[A-Z]/.test(s) && s === s.toUpperCase(), islower: (_v, s) => /[a-z]/.test(s) && s === s.toLowerCase(), zfill: (_v, s, [n]) => s[0] === '-' ? '-' + s.slice(1).padStart(n - 1, '0') : s.padStart(n, '0'), ljust: (_v, s, [n, c]) => s.padEnd(Math.min(n, 10000), c ?? ' '), rjust: (_v, s, [n, c]) => s.padStart(Math.min(n, 10000), c ?? ' '), format: () => raise('AttributeError', '.format() is not supported here; use an f-string'),
  },
  float: { is_integer: (_v, o) => Number.isInteger(o.f) }, int: { bit_length: (_v, o) => o === 0 ? 0 : Math.abs(o).toString(2).length },
};
const tableOf = (o: Val): Record<string, Meth> | undefined => o instanceof List ? M.list : typeof o === 'string' ? M.str : o instanceof Dict ? M.dict : o instanceof PSet ? M.set : o instanceof Deque ? M.deque : o instanceof Tuple ? M.tuple : o instanceof Flt ? M.float : typeof o === 'number' ? M.int : undefined;

const N = (name: string, fn: Native['fn']) => new Native(name, fn);
const pick = (nm: string, less: (vm: VM, a: Val, b: Val) => boolean) => N(nm, (vm, a, kw) => { const v = a.length === 1 ? vm.list(a[0]) : a; if (!v.length) return kw.default !== undefined ? kw.default : raise('ValueError', `${nm}() arg is an empty sequence`); const f = kw.key ?? null; let b = v[0], bk = f === null ? b : vm.call(f, [b]); for (let i = 1; i < v.length; i++) { const k = f === null ? v[i] : vm.call(f, [v[i]]); if (less(vm, k, bk)) { b = v[i]; bk = k } } return b });
export const BUILTINS: Record<string, Val> = {
  print: N('print', (vm, a, kw) => { vm.print(a.map(x => vm.str(x)).join(kw.sep ?? ' ')); return null }),
  len: N('len', (vm, [v]) => v instanceof List || v instanceof Tuple || v instanceof Deque ? v.a.length : typeof v === 'string' ? v.length : v instanceof Dict || v instanceof PSet ? v.m.size : v instanceof Range ? v.n : v instanceof View ? v.d.m.size : v instanceof Inst && v.c.get('__len__') !== undefined ? vm.call(v.c.get('__len__'), [v]) : raise('TypeError', `object of type '${typeName(v)}' has no len()`)),
  range: N('range', (_v, a) => { const n = a.map(x => needInt(x)); if (n[2] === 0) raise('ValueError', 'range() arg 3 must not be zero'); return n.length === 1 ? new Range(0, n[0], 1) : new Range(n[0], n[1], n[2] ?? 1) }),
  sorted: N('sorted', (vm, [v], kw) => new List(vm.sort(vm.list(v), kw))), min: pick('min', (vm, a, b) => vm.lt(a, b)), max: pick('max', (vm, a, b) => vm.lt(b, a)),
  sum: N('sum', (vm, [v, s], kw) => vm.list(v).reduce((x, y) => vm.bin('+', x, y), s ?? kw.start ?? 0)), abs: N('abs', (_v, [x]) => x instanceof Flt ? new Flt(Math.abs(x.f)) : Math.abs(needInt(x, 'a number'))),
  round: N('round', (_v, [x, d]) => { if (!isNum(x)) raise('TypeError', 'round() needs a number'); if (d == null) return int(x instanceof Flt ? (x.f < 0 ? -half(-x.f) : half(x.f)) : +x); return x instanceof Flt ? new Flt(d >= 0 ? Number(x.f.toFixed(d)) : half(x.f / 10 ** -d) * 10 ** -d) : d >= 0 ? x : half(x / 10 ** -d) * 10 ** -d }),
  int: N('int', (_v, [x, b]) => { if (x === undefined) return 0; if (typeof x === 'string') { const t = x.trim().replace(/_/g, ''), base = b ?? 10; if (!/^[+-]?[0-9a-z]+$/i.test(t) || [...t.replace(/^[+-]/, '')].some(c => !(parseInt(c, 36) < base))) raise('ValueError', `invalid literal for int() with base ${base}: '${x}'`); return int(parseInt(t, base)) } if (!isNum(x)) raise('TypeError', `int() cannot use a ${typeName(x)}`); if (!Number.isFinite(num(x))) raise('OverflowError', 'cannot convert float infinity to integer'); return int(Math.trunc(num(x))) }),
  float: N('float', (_v, [x]) => { if (x === undefined) return new Flt(0); if (typeof x === 'string') { const t = x.trim().toLowerCase(); if (/^[+-]?inf(inity)?$/.test(t)) return new Flt(t[0] === '-' ? -Infinity : Infinity); if (t === 'nan') return new Flt(NaN); if (!t || isNaN(+t)) raise('ValueError', `could not convert string to float: '${x}'`); return new Flt(+t) } return new Flt(isNum(x) ? num(x) : raise('TypeError', `float() cannot use a ${typeName(x)}`)) }),
  str: N('str', (vm, [x]) => x === undefined ? '' : vm.str(x)), repr: N('repr', (vm, [x]) => vm.repr(x)), bool: N('bool', (vm, [x]) => x === undefined ? false : vm.truth(x)),
  list: N('list', (vm, [x]) => new List(x === undefined ? [] : vm.list(x))), tuple: N('tuple', (vm, [x]) => new Tuple(x === undefined ? [] : vm.list(x))), set: N('set', (vm, [x]) => mkset(x === undefined ? [] : vm.list(x))), dict: N('dict', (vm, [x], kw) => { const d = new Dict(); M.dict.update(vm, d, x === undefined ? [] : [x], kw); return d }),
  enumerate: N('enumerate', (vm, [v, s], kw) => { const it = vm.iter(v); let i = needInt(s ?? kw.start ?? 0); return new Iter(() => { const x = it.nx(); return x === DONE ? DONE : new Tuple([i++, x]) }) }), zip: N('zip', (vm, a) => { const its = a.map(x => vm.iter(x)); return new Iter(() => { const r: Val[] = []; for (const it of its) { const x = it.nx(); if (x === DONE) return DONE; r.push(x) } return its.length ? new Tuple(r) : DONE }) }),
  reversed: N('reversed', (vm, [v]) => { if (v instanceof Range) return vm.iter(new Range(v.s + v.st * (v.n - 1), v.s - v.st, -v.st)); const a = typeof v === 'string' ? [...v] : v instanceof List || v instanceof Tuple || v instanceof Deque ? v.a : vm.list(v); let i = a.length; return new Iter(() => { if (i <= 0) return DONE; if (v instanceof List) vm.charge(1); return a[--i] }) }),
  any: N('any', (vm, [v]) => { const it = vm.iter(v); for (let x; (x = it.nx()) !== DONE;) if (vm.truth(x)) return true; return false }), all: N('all', (vm, [v]) => { const it = vm.iter(v); for (let x; (x = it.nx()) !== DONE;) if (!vm.truth(x)) return false; return true }),
  map: N('map', (vm, [f, ...v]) => { const its = v.map(x => vm.iter(x)); return new Iter(() => { const a: Val[] = []; for (const it of its) { const x = it.nx(); if (x === DONE) return DONE; a.push(x) } return vm.call(f, a) }) }), filter: N('filter', (vm, [f, v]) => { const it = vm.iter(v); return new Iter(() => { for (let x; (x = it.nx()) !== DONE;) if (vm.truth(f === null ? x : vm.call(f, [x]))) return x; return DONE }) }),
  isinstance: N('isinstance', (_v, [x, c]) => (c instanceof Tuple ? c.a : [c]).some((t: Val) => { if (t instanceof Cls) { if (!(x instanceof Inst)) return false; for (let k: Cls | null = x.c; k; k = k.base) if (k === t) return true; return false } if (!(t instanceof Native)) return raise('TypeError', 'isinstance() arg 2 must be a type'); const n = typeName(x); return n === t.name || (n === 'bool' && t.name === 'int') || (x instanceof Dict && t.name === 'dict') })),
  type: N('type', (_v, [x]) => x instanceof Inst ? x.c : BUILTINS[typeName(x)] ?? raise('TypeError', 'type() cannot name this here')), ord: N('ord', (_v, [c]) => S(c).length === 1 ? c.charCodeAt(0) : raise('TypeError', 'ord() expected a character')), chr: N('chr', (_v, [n]) => String.fromCharCode(needInt(n))), divmod: N('divmod', (vm, [a, b]) => new Tuple([vm.bin('//', a, b), vm.bin('%', a, b)])),
  pow: N('pow', (vm, [a, b, m]) => { if (m === undefined) return vm.bin('**', a, b); let r = 1n, x = BigInt(needInt(a)), e = BigInt(needInt(b)); const q = BigInt(needInt(m)); if (e < 0n) raise('ValueError', 'negative exponents with a modulus are not supported here'); x = ((x % q) + q) % q; while (e > 0n) { if (e & 1n) r = r * x % q; x = x * x % q; e >>= 1n } return big(r % q) }),
  iter: N('iter', (vm, [x]) => vm.iter(x)), next: N('next', (vm, [x, d]) => { const r = vm.iter(x).nx(); return r === DONE ? (d === undefined ? raise('StopIteration', '') : d) : r }), hasattr: N('hasattr', (vm, [o, n]) => { try { vm.attr(o, n); return true } catch { return false } }), getattr: N('getattr', (vm, [o, n, d]) => { try { return vm.attr(o, n) } catch (e) { if (d !== undefined) return d; throw e } }),
  input: N('input', () => raise('RuntimeError', 'there is nobody to ask here; input() does not work in the game')),
};
const F1 = (n: string, f: (x: number) => number) => N(n, (_v, [x]) => new Flt(f(isNum(x) ? num(x) : raise('TypeError', 'expected a number'))));
const NATIVE_MODS: Record<string, Record<string, Val>> = {
  collections: {
    deque: N('deque', (vm, [x, m], kw) => { const mx = m ?? kw.maxlen ?? null, d = new Deque(x === undefined ? [] : vm.list(x), mx); if (mx !== null && d.a.length > mx) d.a = d.a.slice(d.a.length - mx); return d }), defaultdict: N('defaultdict', (vm, [f, x]) => { const d = new Dict(); d.def = f ?? null; if (x !== undefined) M.dict.update(vm, d, [x], {}); return d }), Counter: N('Counter', (vm, [x]) => { const d = new Dict(); d.counter = true; if (x instanceof Dict) for (const [k, v] of x.m.values()) dset(d, k, v); else if (x !== undefined) M.dict.update(vm, d, [x], {}); return d }),
    OrderedDict: N('OrderedDict', () => raise('ImportError', 'OrderedDict is not here. A plain dict already remembers order: delete a key and add it again to move it to the end')),
  },
  math: { inf: new Flt(Infinity), pi: new Flt(Math.PI), sqrt: N('sqrt', (_v, [x]) => num(x) < 0 ? raise('ValueError', 'math domain error') : new Flt(Math.sqrt(num(x)))), floor: N('floor', (_v, [x]) => int(Math.floor(num(x)))), ceil: N('ceil', (_v, [x]) => int(Math.ceil(num(x)))), log2: F1('log2', Math.log2), log: N('log', (_v, [x, b]) => new Flt(b === undefined ? Math.log(num(x)) : Math.log(num(x)) / Math.log(num(b)))), gcd: N('gcd', (_v, [a, b]) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }), isqrt: N('isqrt', (_v, [x]) => { let r = Math.floor(Math.sqrt(x)); while (r * r > x) r--; while ((r + 1) ** 2 <= x) r++; return r }) },
  random: { random: N('random', vm => new Flt(vm.rnd())), randint: N('randint', (vm, [a, b]) => { needInt(a); needInt(b); return b < a ? raise('ValueError', 'empty range for randint()') : a + Math.floor(vm.rnd() * (b - a + 1)) }), uniform: N('uniform', (vm, [a, b]) => new Flt(num(a) + (num(b) - num(a)) * vm.rnd())), choice: N('choice', (vm, [l]) => { const a = vm.list(l); return a.length ? a[Math.floor(vm.rnd() * a.length)] : raise('IndexError', 'cannot choose from an empty list') }), shuffle: N('shuffle', (vm, [l]) => { vm.charge(l.a.length); for (let i = l.a.length - 1; i > 0; i--) { const j = Math.floor(vm.rnd() * (i + 1));[l.a[i], l.a[j]] = [l.a[j], l.a[i]] } return null }) },
  functools: { cache: N('cache', (_v, [f]) => { const d = new Dict(); return N('cached', (vm, a) => { const k = new Tuple(a); vm.charge(1); const e = d.m.get(key(k)); if (e) return e[1]; const r = vm.call(f, a); dset(d, k, r); return r }) }), lru_cache: N('lru_cache', (vm, [f]) => { const c = NATIVE_MODS.functools.cache as Native; return f instanceof Fn ? c.fn(vm, [f], {}) : c }) },
  typing: Object.fromEntries('List Dict Set Tuple Optional Any Deque'.split(' ').map(n => [n, new Dict()])),
};
NATIVE_MODS.typing.List.def = null; for (const k in NATIVE_MODS.typing) NATIVE_MODS.typing[k].def = NATIVE_MODS.collections.defaultdict; // List[int] in a hint must not fail
// Same algorithm as CPython, in Python, so its cost is counted honestly.
const PY_MODS: Record<string, string> = {
  heapq: `
def heappush(heap, item):
    heap.append(item)
    _down(heap, 0, len(heap) - 1)
def heappop(heap):
    last = heap.pop()
    if heap:
        top = heap[0]
        heap[0] = last
        _up(heap, 0)
        return top
    return last
def heapreplace(heap, item):
    top = heap[0]
    heap[0] = item
    _up(heap, 0)
    return top
def heappushpop(heap, item):
    if heap and heap[0] < item:
        item, heap[0] = heap[0], item
        _up(heap, 0)
    return item
def heapify(x):
    for i in reversed(range(len(x) // 2)):
        _up(x, i)
def nlargest(n, it, key=None):
    return sorted(it, key=key, reverse=True)[:n]
def nsmallest(n, it, key=None):
    return sorted(it, key=key)[:n]
def _down(heap, start, pos):
    item = heap[pos]
    while pos > start:
        p = (pos - 1) >> 1
        parent = heap[p]
        if item < parent:
            heap[pos] = parent
            pos = p
            continue
        break
    heap[pos] = item
def _up(heap, pos):
    end = len(heap)
    start = pos
    item = heap[pos]
    child = 2 * pos + 1
    while child < end:
        right = child + 1
        if right < end and not heap[child] < heap[right]:
            child = right
        heap[pos] = heap[child]
        pos = child
        child = 2 * pos + 1
    heap[pos] = item
    _down(heap, start, pos)
`, bisect: `
def bisect_left(a, x, lo=0, hi=None):
    if hi is None:
        hi = len(a)
    while lo < hi:
        m = (lo + hi) // 2
        if a[m] < x:
            lo = m + 1
        else:
            hi = m
    return lo
def bisect_right(a, x, lo=0, hi=None):
    if hi is None:
        hi = len(a)
    while lo < hi:
        m = (lo + hi) // 2
        if x < a[m]:
            hi = m
        else:
            lo = m + 1
    return lo
bisect = bisect_right
def insort(a, x):
    a.insert(bisect_right(a, x), x)
`};
