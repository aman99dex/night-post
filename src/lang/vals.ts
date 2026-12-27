// The kinds of value a program can hold, and small helpers that need no running machine.
import type { Proto } from './compile.ts';
import type { VM } from './vm.ts';
export type Val = any;
export type Kw = Record<string, Val>;
/** The empty keyword list, shared so that ordinary calls make no garbage. */
export const NOKW: Kw = Object.freeze(Object.create(null));
export class Flt { f: number; constructor(f: number) { this.f = f } }
export class List { a: Val[]; constructor(a: Val[]) { this.a = a } }
export class Tuple { a: Val[]; constructor(a: Val[]) { this.a = a } }
/** A namedtuple row: a tuple that also knows its class. */
export class Row extends Tuple { c: Cls; constructor(a: Val[], c: Cls) { super(a); this.c = c } }
export class Dict { m = new Map<any, [Val, Val]>(); def: Val = undefined; counter = false }
export class PSet { m = new Map<any, Val>(); fz = false }
export class Deque { a: Val[]; max: number | null; constructor(a: Val[], max: number | null = null) { this.a = a; this.max = max } }
export class Range { s: number; e: number; st: number; n: number; constructor(s: number, e: number, st: number) { this.s = s; this.e = e; this.st = st; this.n = Math.max(0, Math.ceil((e - s) / st)) } }
export class Slice { lo: Val; hi: Val; st: Val; constructor(lo: Val, hi: Val, st: Val) { this.lo = lo; this.hi = hi; this.st = st } }
export class View { d: Dict; k: string; constructor(d: Dict, k: string) { this.d = d; this.k = k } }
export class Spread { a: Val[]; constructor(a: Val[]) { this.a = a } }
export const DONE = Symbol('done'), YIELDED = Symbol('yield');
export class Iter { nx: () => Val; g: Gen | null; constructor(nx: () => Val, g: Gen | null = null) { this.nx = nx; this.g = g } }
export type Env = { v: Val[]; up: Env | null };
export class Fn { p: Proto; env: Env | null; defs: Val[]; g: Map<string, Val>; d: Map<string, Val> | null = null; constructor(p: Proto, env: Env | null, defs: Val[], g: Map<string, Val>) { this.p = p; this.env = env; this.defs = defs; this.g = g } }
/** A function written in TypeScript. One made with `new Native` belongs to the game world: the run looks at the world before and after it. */
export class Native {
  name: string; fn: (vm: VM, a: Val[], kw: Kw) => Val; lo = 0; hi = Infinity; kws: string[] | null = null;
  /** Part of the language, so it cannot end a wave. */ pure = false; /** int, str, list and the like. */ ty = false; /** Takes self when read from an object. */ meth = false; d: Map<string, Val> | null = null;
  constructor(name: string, fn: (vm: VM, a: Val[], kw: Kw) => Val) { this.name = name; this.fn = fn }
}
/** N('sorted 1 1 key reverse', fn): name, fewest and most plain arguments, then the names that may be given. No numbers means anything goes. */
export const N = (spec: string, fn: Native['fn']) => { const [name, lo, hi, ...k] = spec.split(' '), n = new Native(name, fn); n.pure = true; if (lo) { n.lo = +lo; n.hi = hi === '*' ? Infinity : +hi; n.kws = k[0] === '*' ? null : k } return n };
export class Cls {
  name: string; bases: Cls[]; d: Map<string, Val>; mro: Cls[]; exc: boolean; sys = false; /** 0: by identity, 1: own __hash__, 2: cannot be a key. */ hk = -1;
  /** Setting an attribute needs a closer look: a property, a frozen dataclass or an enum. */ guard = false; frozen = false; abs: string[] = []; ann: string[] = []; fields: any[] | null = null; members: Inst[] | null = null; row: string[] | null = null; doc: string | null = null;
  constructor(name: string, bases: Cls[], d: Map<string, Val>) {
    this.name = name; this.bases = bases; this.d = d; this.mro = [this]; const q = [...bases.map(b => b.mro.slice()), bases.slice()];
    for (; ;) { const live = q.filter(x => x.length); if (!live.length) break; const h = live.map(x => x[0]).find(c => !live.some(x => x.indexOf(c) > 0)); if (!h) raise('TypeError', `the base classes of ${name} cannot be put in one order`); this.mro.push(h!); for (const x of live) if (x[0] === h) x.shift() }
    this.exc = bases.some(b => b.exc);
  }
  get(n: string): Val { const m = this.mro; for (let i = 0; i < m.length; i++) { const x = m[i].d.get(n); if (x !== undefined) return x } return undefined }
}
export class Inst { c: Cls; d = new Map<string, Val>(); constructor(c: Cls) { this.c = c } }
export class Bound { self: Val; f: Val; constructor(self: Val, f: Val) { this.self = self; this.f = f } }
export class Prop { get: Val; set: Val; constructor(get: Val, set: Val = null) { this.get = get; this.set = set } }
export class Static { f: Val; constructor(f: Val) { this.f = f } }
export class ClassM { f: Val; constructor(f: Val) { this.f = f } }
export class Super { c: Cls; o: Val; constructor(c: Cls, o: Val) { this.c = c; this.o = o } }
/** Anything from typing: it can be called, indexed and extended, and does nothing. */
export class Hint { name: string; constructor(name: string) { this.name = name } }
/** One-of-a-kind values such as NotImplemented and Ellipsis. */
export class Only { name: string; constructor(name: string) { this.name = name } }
export const NOTIMPL = new Only('NotImplemented'), ELLIPSIS = new Only('Ellipsis');
export class Mod { name: string; g: Map<string, Val>; any: boolean; constructor(name: string, g: Map<string, Val>, any = false) { this.name = name; this.g = g; this.any = any } }
/** A thing from the game world, such as a letter. Players can read it but not change it. */
export class Host { kind: string; at: Record<string, Val>; constructor(kind: string, at: Record<string, Val>) { this.kind = kind; this.at = at } }
export type Frame = { p: Proto; pc: number; st: Val[]; env: Env; g: Map<string, Val>; tr: [number, number, number][] | null; ex: Val[] | null; self: Inst | null; cls: Cls | null };
export class Gen { fr: Frame; done = false; busy = false; ret: Val = null; constructor(fr: Frame) { this.fr = fr } }
export class PyErr extends Error { v: Inst; line = 0; file = 'main'; constructor(v: Inst) { super(v.c.name); this.v = v } }
/** Stops the program from outside: dawn, lightning, the end of the wave or a stuck loop. Player code cannot catch it. */
export class Halt extends Error { why: string; constructor(why: string) { super(why); this.why = why } }

export const sysCls = (n: string, b: Cls[] = [], d: Record<string, Val> = {}) => { const c = new Cls(n, b, new Map(Object.entries(d))); c.sys = true; return c };
export const EXC: Record<string, Cls> = {}; const base = EXC.BaseException = sysCls('BaseException'); base.exc = true; const root = EXC.Exception = sysCls('Exception', [base]);
for (const [n, b] of [['ValueError'], ['TypeError'], ['LookupError'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['NameError'], ['AttributeError'], ['ArithmeticError'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['RuntimeError'], ['RecursionError', 'RuntimeError'], ['NotImplementedError', 'RuntimeError'], ['StopIteration'], ['AssertionError'], ['ImportError'], ['MemoryError'], ['OSError'], ['TimeoutError', 'OSError'], ['ConnectionError', 'OSError'], ['PermissionError', 'OSError'], ['FrozenInstanceError', 'AttributeError'], ['GeneratorExit', 'BaseException']]) EXC[n] = sysCls(n, [b ? EXC[b] : root]);
export const excClass = (n: string) => Object.hasOwn(EXC, n) ? EXC[n] : EXC[n] = sysCls(n, [root]);
export const raise = (type: string, msg: Val): never => { const i = new Inst(excClass(type)); i.d.set('args', new Tuple([msg])); throw new PyErr(i) };
export const OBJECT = sysCls('object');

export const typeName = (v: Val): string => v === undefined ? 'nothing' : v === null ? 'NoneType' : typeof v === 'number' ? 'int' : typeof v === 'string' ? 'str' : typeof v === 'boolean' ? 'bool' : v instanceof Flt ? 'float' : v instanceof List ? 'list' : v instanceof Row ? v.c.name : v instanceof Tuple ? 'tuple' : v instanceof Dict ? (v.counter ? 'Counter' : v.def !== undefined ? 'defaultdict' : 'dict') : v instanceof PSet ? (v.fz ? 'frozenset' : 'set') : v instanceof Deque ? 'deque' : v instanceof Range ? 'range' : v instanceof Native ? (v.ty ? 'type' : 'function') : v instanceof Fn ? 'function' : v instanceof Bound ? 'method' : v instanceof Inst ? v.c.name : v instanceof Host ? v.kind : v instanceof Cls ? 'type' : v instanceof Gen ? 'generator' : v instanceof Mod ? 'module' : v instanceof Slice ? 'slice' : v instanceof View ? 'dict_' + v.k : v instanceof Prop ? 'property' : v instanceof Super ? 'super' : v instanceof Only ? (v === ELLIPSIS ? 'ellipsis' : 'NotImplementedType') : v instanceof Hint ? 'typing.' + v.name : 'iterator';
export const isNum = (v: Val) => typeof v === 'number' || typeof v === 'boolean' || v instanceof Flt;
export const num = (v: Val): number => v instanceof Flt ? v.f : +v;
/** Reads a number argument, or explains what was wrong. */
export const needNum = (v: Val): number => isNum(v) ? num(v) : raise('TypeError', `expected a number, got ${typeName(v)}`);
export const int = (n: number): number => Number.isSafeInteger(n) ? (n === 0 ? 0 : n) : raise('OverflowError', 'whole numbers above 9,007,199,254,740,991 are not supported in this game');
export const big = (b: bigint) => int(Number(b));
export const needInt = (v: Val, what = 'a whole number'): number => typeof v === 'number' ? v : typeof v === 'boolean' ? +v : raise('TypeError', `expected ${what}, got ${typeName(v)}`);
export function fstr(f: number): string {
  if (f === Infinity) return 'inf'; if (f === -Infinity) return '-inf'; if (f !== f) return 'nan'; if (Object.is(f, -0)) return '-0.0';
  const a = Math.abs(f); if (a && (a >= 1e16 || a < 1e-4)) return f.toExponential().replace(/e([+-])(\d)$/, 'e$10$2'); const s = String(f); return /\./.test(s) ? s : s + '.0';
}
/** Rounds halves to the even neighbour, as Python does. */
export const half = (n: number) => { const f = Math.floor(n), d = n - f; return d < .5 ? f : d > .5 ? f + 1 : f % 2 ? f + 1 : f };
/** cyrb53: the same text always gives the same 53-bit number, in every run. */
export const strHash = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return 4294967296 * (2097151 & b) + (a >>> 0) };
export const HOSTILE = 1_000_000, BIGLIST = 3_000_000;
/** Tuples up to 8 items are records and texts up to 64 characters are words: reading them is thinking. Anything longer is data and costs like a list. */
export const RECORD = 8, WORD = 64;
export const isWide = (v: Val) => v instanceof Tuple && v.a.length > RECORD;
