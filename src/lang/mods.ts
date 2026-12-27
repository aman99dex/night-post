// The modules a program can import. Those that touch data charge for it.
import { sysCls, big, Bound, Cls, Deque, Dict, DONE, EXC, Flt, Fn, half, Hint, Host, Inst, int, isNum, isWide, Iter, List, Mod, N, Native, needInt, needNum, NOKW, NOTIMPL, num, Only, PSet, Prop, raise, Range, RECORD, Row, Tuple, typeName, WORD, type Kw, type Val } from './vals.ts';
import { ABC, ABSTRACT, ENUM, M, NAMEDTUPLE, T } from './lib.ts';
import type { VM } from './vm.ts';
/** A generated method: it takes self when it is read from an object. */
const method = (spec: string, fn: Native['fn']) => { const n = N(spec, fn); n.meth = true; return n };
const named = (n: Native, d: Record<string, Val>) => { n.d = new Map(Object.entries(d)); return n };
const nameOf = (f: Val): string => f instanceof Fn ? (f.d?.get('__name__') ?? f.p.name) : f instanceof Native || f instanceof Cls ? f.name : f instanceof Bound ? nameOf(f.f) : typeName(f);
/** The error function: a series near 0, and a continued fraction for the tail, where 1 - erf would lose every digit. */
const erf = (x: number) => { let t = x, s = x; for (let n = 1; n < 60; n++) s += t *= 2 * x * x / (2 * n + 1); return x !== x ? x : 2 / Math.sqrt(Math.PI) * Math.exp(-x * x) * s }, erfc = (x: number) => { if (x === Infinity) return 0; let f = 0; for (let k = 120; k > 0; k--) f = k / 2 / (x + f); return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f) };
const F1 = (n: string, f: (x: number) => number) => N(n + ' 1 1', (_v, [x]) => { const a = needNum(x), r = f(a); if (r !== r && a === a) raise('ValueError', `math domain error: ${n}() cannot take ${a}`); if (!Number.isFinite(r) && Number.isFinite(a)) raise(n.startsWith('log') ? 'ValueError' : 'OverflowError', n.startsWith('log') ? `math domain error: ${n}() needs a number above 0` : 'math range error'); return new Flt(r) });
const ints = (a: Val[]) => a.map(x => Math.abs(needInt(x))), gcd = (a: number, b: number) => { while (b) [a, b] = [b, a % b]; return a };
const times = (a: number, b: number, n = a) => { let r = 1n; for (let i = a; i > b; i--) { r *= BigInt(i); if (r > 9007199254740991n && n === a) return big(r) } return r };
/** Does walking this cost ticks? Ranges, records and words are free. */
const pays = (v: Val) => !(v instanceof Range || (v instanceof Tuple && !isWide(v)) || (typeof v === 'string' && v.length <= WORD));

/** @cache and @lru_cache: one tick for each look into the memory. With a maxsize the entry unused the longest is dropped. */
const cached = (f: Val, max: number | null) => {
  const d = new Dict(), sep = new Only('kw'); let hits = 0, miss = 0;
  return named(method(nameOf(f), (vm, a, kw) => {
    const names = Object.keys(kw), t = new Tuple(names.length ? [...a, sep, ...names.flatMap(k => [k, kw[k]])] : a); vm.charge(vm.width(t)); const k = vm.key(t, d.m), e = d.m.get(k);
    if (e) { hits++; if (max !== null) { d.m.delete(k); d.m.set(k, e) } return e[1] } miss++; const r = vm.call(f, a, kw); vm.dset(d, t, r); if (max !== null && d.m.size > max) d.m.delete(d.m.keys().next().value); return r;
  }), { __name__: nameOf(f), __wrapped__: f, cache_clear: N('cache_clear 0 0', () => { d.m.clear(); hits = miss = 0; return null }), cache_info: N('cache_info 0 0', () => row('CacheInfo', ['hits', 'misses', 'maxsize', 'currsize'], [hits, miss, max, d.m.size])) });
};
const rowClass = (n: string, f: string[], defs: Val[] = []) => { const c = new Cls(n, [NAMEDTUPLE], new Map()); c.row = f; defs.forEach((x, i) => c.d.set('_def_' + f[f.length - defs.length + i], x)); return c };
const row = (n: string, f: string[], a: Val[]) => new Row(a, rowClass(n, f));

type Field = { n: string; def: Val; fac: Val; init: boolean; repr: boolean; cmp: boolean; kw: boolean };
class Spec { f: Omit<Field, 'n'>; constructor(f: Omit<Field, 'n'>) { this.f = f } }
const yes = (vm: VM, kw: Kw, k: string, d: boolean) => kw[k] === undefined || kw[k] === null ? d : vm.truth(kw[k]);
function dataclass(vm: VM, c: Val, kw: Kw): Val {
  if (!(c instanceof Cls)) raise('TypeError', `@dataclass goes above a class, not a ${typeName(c)}`);
  const all = new Map<string, Field>(), frozen = yes(vm, kw, 'frozen', false), eq = yes(vm, kw, 'eq', true), set = (n: string, f: Native['fn'], spec = '1 *') => { if (!c.d.has(n)) c.d.set(n, method(n + ' ' + spec, f)) };
  for (const b of c.mro.slice(1).reverse()) for (const f of b.fields ?? []) { all.set(f.n, f); if (b.frozen !== frozen) raise('TypeError', 'a frozen dataclass and a normal one cannot extend each other') }
  for (const n of c.ann) {
    const x = c.d.get(n); if (x instanceof List || x instanceof Dict || x instanceof PSet || x instanceof Deque) raise('ValueError', `mutable default ${typeName(x)} for field ${n} would be shared by every object: use field(default_factory=${typeName(x)})`);
    const f = x instanceof Spec ? x.f : { def: x, fac: undefined, init: true, repr: true, cmp: true, kw: false }; all.set(n, { ...f, n, kw: f.kw || yes(vm, kw, 'kw_only', false) }); if (x instanceof Spec) { if (f.def === undefined) c.d.delete(n); else c.d.set(n, f.def) }
  }
  const fs = c.fields = [...all.values()] as Field[], args = fs.filter(f => f.init), pos = args.filter(f => !f.kw), cmp = fs.filter(f => f.cmp), key = (o: Inst) => new Tuple(cmp.map(f => o.d.get(f.n)));
  let seen = ''; for (const f of pos) if (f.def !== undefined || f.fac !== undefined) seen ||= f.n; else if (seen) raise('TypeError', `non-default argument '${f.n}' follows default argument '${seen}'`);
  set('__init__', (vm, [o, ...a], k) => {
    if (a.length > pos.length) raise('TypeError', `${c.name}() takes ${pos.length} arguments but ${a.length} were given`); for (const q in k) if (!args.some(f => f.n === q)) raise('TypeError', `${c.name}() has no argument called '${q}'`);
    for (const f of fs) { const i = f.init ? pos.indexOf(f) : -1; let x = i >= 0 && i < a.length ? a[i] : undefined; if (f.init && k[f.n] !== undefined) { if (x !== undefined) raise('TypeError', `${c.name}() got '${f.n}' twice`); x = k[f.n] } if (x === undefined) x = f.fac !== undefined ? vm.call(f.fac, []) : f.def; if (x === undefined) { if (f.init) raise('TypeError', `${c.name}() is missing the argument '${f.n}'`); continue } o.d.set(f.n, x) }
    const p = o.c.get('__post_init__'); if (p !== undefined) vm.call(p, [o]); return null;
  }, '1 * *');
  if (yes(vm, kw, 'repr', true)) set('__repr__', (vm, [o]) => `${o.c.name}(${fs.filter(f => f.repr).map(f => `${f.n}=${o.d.has(f.n) ? vm.repr(o.d.get(f.n)) : vm.repr(f.def ?? null)}`).join(', ')})`);
  if (eq) set('__eq__', (vm, [a, b]) => b instanceof Inst && a.c === b.c ? vm.eq(key(a), key(b)) : NOTIMPL);
  if (yes(vm, kw, 'order', false)) for (const [n, op] of [['__lt__', '<'], ['__le__', '<='], ['__gt__', '>'], ['__ge__', '>=']]) set(n, (vm, [a, b]) => b instanceof Inst && a.c === b.c ? vm.cmp(op, key(a), key(b)) : NOTIMPL);
  if (!c.d.has('__hash__')) { if ((eq && frozen) || yes(vm, kw, 'unsafe_hash', false)) set('__hash__', (vm, [o]) => vm.hash(key(o))); else if (eq) c.d.set('__hash__', null) }
  if (!c.d.has('__match_args__')) c.d.set('__match_args__', new Tuple(pos.map(f => f.n))); c.hk = -1; if (frozen) c.frozen = c.guard = true; return c;
}
const fieldsOf = (x: Val): Field[] => (x instanceof Cls ? x : x instanceof Inst ? x.c : null)?.fields ?? raise('TypeError', `expected a dataclass, got ${typeName(x)}`);
const plainData = (vm: VM, v: Val, f: (o: Inst) => Val): Val => v instanceof Inst && v.c.fields ? f(v) : v instanceof List ? new List(vm.list(v).map(x => plainData(vm, x, f))) : v instanceof Tuple && !(v instanceof Row) ? new Tuple(vm.list(v).map(x => plainData(vm, x, f))) : v instanceof Dict ? (() => { const d = new Dict(); vm.charge(v.m.size); for (const [k, x] of v.m.values()) vm.dset(d, k, plainData(vm, x, f)); return d })() : v;

/** copy.copy and copy.deepcopy. One tick for each item copied. */
const shallow = (vm: VM, v: Val): Val => { if (v instanceof List) return M.list.copy(vm, v, [], NOKW); if (v instanceof Dict) return M.dict.copy(vm, v, [], NOKW); if (v instanceof PSet) return v.fz ? v : M.set.copy(vm, v, [], NOKW); if (v instanceof Deque) return M.deque.copy(vm, v, [], NOKW); if (v instanceof Inst && !v.c.members) { const o = new Inst(v.c); o.d = new Map(v.d); return o } return v };
const deep = (vm: VM, v: Val, memo: Map<any, Val>): Val => {
  if (typeof v !== 'object' || v === null) return v; const old = memo.get(v); if (old !== undefined) return old; const go = (x: Val) => deep(vm, x, memo);
  if (v instanceof List || v instanceof Deque) { const r = v instanceof List ? new List([]) : new Deque([], v.max); memo.set(v, r); vm.charge(v.a.length); for (const x of v.a) r.a.push(go(x)); return r }
  if (v instanceof Tuple) { if (isWide(v)) vm.charge(v.a.length); const a = v.a.map(go); if (a.every((x, i) => x === v.a[i])) return v; const r = v instanceof Row ? new Row(a, v.c) : new Tuple(a); memo.set(v, r); return r }
  if (v instanceof Dict) { const r = new Dict(); r.def = v.def; r.counter = v.counter; memo.set(v, r); vm.charge(v.m.size); for (const [k, x] of v.m.values()) vm.dset(r, go(k), go(x)); return r }
  if (v instanceof PSet) { const r = new PSet(); r.fz = v.fz; memo.set(v, r); vm.charge(v.m.size); for (const x of v.m.values()) vm.sadd(r, go(x)); return r }
  if (v instanceof Inst && !v.c.members) { const r = new Inst(v.c); memo.set(v, r); for (const [k, x] of v.d) r.d.set(k, go(x)); return r } return v;
};

/** Every way to pick from pools, in Python's order. `next` moves the positions on and says whether there are more. */
const picks = (vm: VM, pay: boolean, first: number[] | null, get: (i: number[]) => Val[], next: (i: number[]) => boolean) => { let at = first; return new Iter(() => { if (!at) return DONE; if (pay) vm.charge(1); const r = new Tuple(get(at)); if (!next(at)) at = null; return r }) };
const size = (r: Val, n: number) => { const k = r == null ? n : needInt(r); return k < 0 ? raise('ValueError', 'r must not be negative') : k };
const itertools = (): Record<string, Val> => {
  const chain = (vm: VM, outer: () => Val) => { let it: Iter | null = null; return new Iter(() => { for (; ;) { if (!it) { const x = outer(); if (x === DONE) return DONE; it = vm.iter(x) } const x = it.nx(); if (x !== DONE) return x; it = null } }) };
  return {
    count: N('count 0 2 start step', (vm, [a, b], kw) => { let x = a ?? kw.start ?? 0; const st = b ?? kw.step ?? 1; needNum(x); needNum(st); return new Iter(() => { const r = x; x = vm.bin('+', x, st); return r }) }),
    chain: named(N('chain', (vm, a) => { let i = 0; return chain(vm, () => i < a.length ? a[i++] : DONE) }), { from_iterable: N('from_iterable 1 1', (vm, [a]) => { const it = vm.iter(a); return chain(vm, () => it.nx()) }) }),
    islice: N('islice 2 4', (vm, [v, a, b, c]) => { const it = vm.iter(v), lone = b === undefined && c === undefined, lo = lone ? 0 : a === null ? 0 : needInt(a), e = lone ? a : b, hi = e == null ? Infinity : needInt(e), st = c == null ? 1 : needInt(c); if (lo < 0 || hi < 0 || st < 1) raise('ValueError', 'islice() needs positions of 0 or more'); let at = 0, want = lo; return new Iter(() => { if (want >= hi) { while (at < hi && hi !== Infinity) { at++; if (it.nx() === DONE) break } at = Infinity; return DONE } for (; ;) { const x = it.nx(); if (x === DONE) { want = Infinity; return DONE } if (at++ === want) { want += st; return x } } }) }),
    accumulate: N('accumulate 1 2 func initial', (vm, [v, g], kw) => { const it = vm.iter(v), f = g ?? kw.func ?? null; let t: Val = kw.initial ?? undefined, first = t !== undefined; return new Iter(() => { if (first) { first = false; return t } const x = it.nx(); if (x === DONE) return DONE; return t = t === undefined ? x : f === null ? vm.bin('+', t, x) : vm.call(f, [t, x]) }) }),
    groupby: N('groupby 1 2 key', (vm, [v, g], kw) => { const it = vm.iter(v), f = g ?? kw.key ?? null; let x: Val, k: Val, turn = 0; const step = () => { x = it.nx(); if (x !== DONE) k = f === null ? x : vm.call(f, [x]) }; step(); let cur: Val, open = false; return new Iter(() => { if (open) while (x !== DONE && vm.eq(k, cur)) step(); if (x === DONE) return DONE; open = true; cur = k; const me = ++turn; return new Tuple([cur, new Iter(() => { if (me !== turn || x === DONE || !vm.eq(k, cur)) return DONE; const r = x; step(); return r })]) }) }),
    pairwise: N('pairwise 1 1', (vm, [v]) => { const it = vm.iter(v); let a: Val; return new Iter(() => { if (a === undefined) { a = it.nx(); if (a === DONE) return DONE } if (a === DONE) return DONE; const b = it.nx(); if (b === DONE) { a = DONE; return DONE } const r = new Tuple([a, b]); a = b; return r }) }),
    product: N('product 0 * repeat', (vm, a, kw) => { const p = a.map(x => vm.list(x)), n = needInt(kw.repeat ?? 1), q = Array.from({ length: Math.max(0, n) }, () => p).flat(); return picks(vm, a.some(pays), q.some(x => !x.length) ? null : q.map(() => 0), i => i.map((k, j) => q[j][k]), i => { for (let j = i.length - 1; j >= 0; j--) { if (++i[j] < q[j].length) return true; i[j] = 0 } return false }) }),
    combinations: N('combinations 2 2', (vm, [v, r]) => { const p = vm.list(v), n = p.length, k = size(r, n); return picks(vm, pays(v), k > n ? null : Array.from({ length: k }, (_, i) => i), i => i.map(j => p[j]), i => { let j = k - 1; while (j >= 0 && i[j] === n - k + j) j--; if (j < 0) return false; i[j]++; for (j++; j < k; j++) i[j] = i[j - 1] + 1; return true }) }),
    combinations_with_replacement: N('combinations_with_replacement 2 2', (vm, [v, r]) => { const p = vm.list(v), n = p.length, k = size(r, n); return picks(vm, pays(v), k && !n ? null : Array.from({ length: k }, () => 0), i => i.map(j => p[j]), i => { let j = k - 1; while (j >= 0 && i[j] === n - 1) j--; if (j < 0) return false; i.fill(i[j] + 1, j); return true }) }),
    permutations: N('permutations 1 2', (vm, [v, r]) => { const p = vm.list(v), n = p.length, k = size(r, n); return picks(vm, pays(v), k > n ? null : Array.from({ length: k }, (_, i) => i), i => i.map(j => p[j]), i => { for (let j = k - 1; j >= 0; j--) { const used = new Set(i.slice(0, j)); let x = i[j] + 1; while (x < n && used.has(x)) x++; if (x >= n) continue; i[j] = x; used.add(x); let q = 0; for (let m = j + 1; m < k; m++) { while (used.has(q)) q++; i[m] = q; used.add(q) } return true } return false }) }),
    repeat: N('repeat 1 2 times', (_vm, [x, n], kw) => { let k = n ?? kw.times ?? Infinity; return new Iter(() => k-- > 0 ? x : DONE) }),
    cycle: N('cycle 1 1', (vm, [v]) => { const it = vm.iter(v), a: Val[] = []; let i = -1; return new Iter(() => { if (i < 0) { const x = it.nx(); if (x !== DONE) { a.push(x); return x } i = 0 } if (!a.length) return DONE; if (pays(v)) vm.charge(1); return a[i++ % a.length] }) }),
    takewhile: N('takewhile 2 2', (vm, [f, v]) => { const it = vm.iter(v); let on = true; return new Iter(() => { if (!on) return DONE; const x = it.nx(); if (x !== DONE && vm.truth(vm.call(f, [x]))) return x; on = false; return DONE }) }),
    dropwhile: N('dropwhile 2 2', (vm, [f, v]) => { const it = vm.iter(v); let on = false; return new Iter(() => { for (; ;) { const x = it.nx(); if (x === DONE || on || !vm.truth(vm.call(f, [x]))) { on = true; return x } } }) }),
    starmap: N('starmap 2 2', (vm, [f, v]) => { const it = vm.iter(v); return new Iter(() => { const x = it.nx(); return x === DONE ? DONE : vm.call(f, vm.list(x)) }) }),
    zip_longest: N('zip_longest 0 * fillvalue', (vm, a, kw) => { const its: (Iter | null)[] = a.map(x => vm.iter(x)); let live = its.length; return new Iter(() => { if (!live) return DONE; const r = its.map((it, i) => { if (!it) return kw.fillvalue ?? null; const x = it.nx(); if (x !== DONE) return x; its[i] = null; live--; return kw.fillvalue ?? null }); return live ? new Tuple(r) : DONE }) }),
    batched: N('batched 2 2', (vm, [v, n]) => { const it = vm.iter(v); if (needInt(n) < 1) raise('ValueError', 'n must be at least one'); return new Iter(() => { const r: Val[] = []; while (r.length < n) { const x = it.nx(); if (x === DONE) break; r.push(x) } return r.length ? new Tuple(r) : DONE }) }),
  };
};

const mods = (): Record<string, Record<string, Val>> => {
  const partial = N('partial 1 * *', (_vm, [f, ...a], kw) => named(N('partial', (vm, b, k) => vm.call(f, [...a, ...b], k === NOKW ? kw : Object.assign(Object.create(null), kw, k))), { func: f, args: new Tuple(a) }));
  const op = (n: string, o: string) => N(n + ' 2 2', (vm, [a, b]) => vm.bin(o, a, b)), rel = (n: string, o: string) => N(n + ' 2 2', (vm, [a, b]) => vm.cmp(o, a, b));
  const seeded = (n: number) => { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
  /** The items to draw from. Drawing one costs one tick, however long the list is. */
  const pool = (vm: VM, l: Val, n: number): ((i: number) => Val) & { n: number } => { const a = l instanceof List || l instanceof Tuple || typeof l === 'string' ? l instanceof List || l instanceof Tuple ? l.a : [...l] : l instanceof Range ? null : raise('TypeError', `cannot choose from a ${typeName(l)}. Make it a list first`); vm.charge(pays(l) ? n : 0); return Object.assign((i: number) => a ? a[i] : l.s + l.st * i, { n: a ? a.length : l.n }) };
  const gauss = N('gauss 0 2 mu sigma', (vm, [m, s], kw) => new Flt(num(m ?? kw.mu ?? 0) + num(s ?? kw.sigma ?? 1) * Math.sqrt(-2 * Math.log(1 - vm.rnd())) * Math.cos(2 * Math.PI * vm.rnd())));
  const abstractmethod = N('abstractmethod 1 1', (_v, [f]) => { ABSTRACT.add(f); return f });
  return {
    collections: {
      deque: T('deque 0 2 maxlen iterable', (vm, [x, m], kw) => { x ??= kw.iterable; const mx = m ?? kw.maxlen ?? null, d = new Deque(x == null ? [] : vm.list(x), mx); if (mx !== null && needInt(mx) < 0) raise('ValueError', 'maxlen must not be negative'); if (mx !== null && d.a.length > mx) d.a = d.a.slice(d.a.length - mx); return d }),
      defaultdict: T('defaultdict 0 2 *', (vm, [f, x], kw) => { const d = new Dict(); d.def = f ?? null; M.dict.update(vm, d, x === undefined ? [] : [x], kw); return d }),
      Counter: T('Counter 0 1 *', (vm, [x], kw) => { const d = new Dict(); d.counter = true; M.dict.update(vm, d, x == null ? [] : [x], kw); return d }),
      namedtuple: N('namedtuple 2 2 defaults', (vm, [n, f], kw) => { const a = typeof f === 'string' ? f.trim().split(/[\s,]+/) : vm.list(f); if (typeof n !== 'string' || a.some(x => typeof x !== 'string' || !/^[a-z]\w*$/i.test(x))) raise('ValueError', 'namedtuple() needs a name and field names that start with a letter'); return rowClass(n, a, kw.defaults == null ? [] : vm.list(kw.defaults)) }),
      OrderedDict: N('OrderedDict', () => raise('ImportError', 'OrderedDict is not here. A plain dict already remembers order: delete a key and add it again to move it to the end')),
    },
    math: {
      inf: new Flt(Infinity), nan: new Flt(NaN), pi: new Flt(Math.PI), e: new Flt(Math.E), tau: new Flt(2 * Math.PI),
      ...Object.fromEntries((['sqrt', 'exp', 'expm1', 'log2', 'log10', 'log1p', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'cbrt'] as const).map(n => [n, F1(n, Math[n])])), fabs: F1('fabs', Math.abs), erf: F1('erf', x => Math.abs(x) < 2.5 ? erf(x) : Math.sign(x) * (1 - erfc(Math.abs(x)))), erfc: F1('erfc', x => x < 2.5 ? 1 - erf(x) : erfc(x)), radians: F1('radians', x => x * Math.PI / 180), degrees: F1('degrees', x => x * 180 / Math.PI),
      floor: N('floor 1 1', (_v, [x]) => whole(Math.floor(needNum(x)))), ceil: N('ceil 1 1', (_v, [x]) => whole(Math.ceil(needNum(x)))), trunc: N('trunc 1 1', (_v, [x]) => whole(Math.trunc(needNum(x)))),
      log: N('log 1 2', (_v, [x, b]) => { if (needNum(x) <= 0 || (b !== undefined && needNum(b) <= 0)) raise('ValueError', 'math domain error: log() needs a number above 0'); return new Flt(b === undefined ? Math.log(num(x)) : Math.log(num(x)) / Math.log(num(b))) }), pow: N('pow 2 2', (_v, [a, b]) => { const r = needNum(a) ** needNum(b); return r !== r && num(a) === num(a) && num(b) === num(b) ? raise('ValueError', 'math domain error') : !Number.isFinite(r) && Number.isFinite(num(a)) && Number.isFinite(num(b)) ? raise('OverflowError', 'math range error') : new Flt(r) }), atan2: N('atan2 2 2', (_v, [a, b]) => new Flt(Math.atan2(needNum(a), needNum(b)))), copysign: N('copysign 2 2', (_v, [a, b]) => new Flt(Object.is(Math.sign(needNum(b)), -0) || num(b) < 0 ? -Math.abs(needNum(a)) : Math.abs(needNum(a)))),
      gcd: N('gcd', (_v, a) => ints(a).reduce(gcd, 0)), lcm: N('lcm', (_v, a) => ints(a).reduce((x, y) => x && y ? int(x / gcd(x, y) * y) : 0, 1)), isqrt: N('isqrt 1 1', (_v, [x]) => { if (needInt(x) < 0) raise('ValueError', 'isqrt() argument must be nonnegative'); let r = Math.floor(Math.sqrt(x)); while (r * r > x) r--; while ((r + 1) ** 2 <= x) r++; return r }),
      factorial: N('factorial 1 1', (_v, [n]) => needInt(n) < 0 ? raise('ValueError', 'factorial() not defined for negative values') : n > 18 ? int(NaN) : big(BigInt(times(n, 0)))), comb: N('comb 2 2', (_v, [n, k]) => { if (needInt(n) < 0 || needInt(k) < 0) raise('ValueError', 'comb() needs numbers of 0 or more'); if (k > n) return 0; let r = 1n; const m = Math.min(k, n - k); for (let i = 1; i <= m; i++) { r = r * BigInt(n - m + i) / BigInt(i); if (r > 9007199254740991n) return big(r) } return big(r) }), perm: N('perm 1 2', (_v, [n, k = n]) => { if (needInt(n) < 0 || needInt(k) < 0) raise('ValueError', 'perm() needs numbers of 0 or more'); return k > n ? 0 : big(BigInt(times(n, n - k))) }),
      prod: N('prod 1 1 start', (vm, [v], kw) => vm.list(v).reduce((x, y) => vm.bin('*', x, y), kw.start ?? 1)), fsum: N('fsum 1 1', (vm, [v]) => { const ps: number[] = []; for (const q of vm.list(v)) { let x = needNum(q), i = 0; for (let y of ps) { if (Math.abs(x) < Math.abs(y)) [x, y] = [y, x]; const hi = x + y, lo = y - (hi - x); if (lo) ps[i++] = lo; x = hi } ps.length = i; ps.push(x) } let s = 0; for (let i = ps.length - 1; i >= 0; i--) s += ps[i]; return new Flt(s) }),
      hypot: N('hypot', (_v, a) => new Flt(Math.hypot(...a.map(needNum)))), dist: N('dist 2 2', (vm, [p, q]) => { const a = vm.list(p), b = vm.list(q); if (a.length !== b.length) raise('ValueError', 'both points must have the same number of dimensions'); return new Flt(Math.hypot(...a.map((x, i) => needNum(x) - needNum(b[i])))) }), sumprod: N('sumprod 2 2', (vm, [p, q]) => { const a = vm.list(p), b = vm.list(q); if (a.length !== b.length) raise('ValueError', 'Inputs are not the same length'); return a.reduce((s, x, i) => vm.bin('+', s, vm.bin('*', x, b[i])), 0) }),
      isclose: N('isclose 2 2 rel_tol abs_tol', (_v, [a, b], kw) => { const x = needNum(a), y = needNum(b); return x === y || (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= Math.max((kw.rel_tol === undefined ? 1e-9 : needNum(kw.rel_tol)) * Math.max(Math.abs(x), Math.abs(y)), kw.abs_tol === undefined ? 0 : needNum(kw.abs_tol))) }), isnan: N('isnan 1 1', (_v, [x]) => needNum(x) !== needNum(x)), isinf: N('isinf 1 1', (_v, [x]) => Math.abs(needNum(x)) === Infinity), isfinite: N('isfinite 1 1', (_v, [x]) => Number.isFinite(needNum(x))),
    },
    random: {
      random: N('random 0 0', vm => new Flt(vm.rnd())), randint: N('randint 2 2', (vm, [a, b]) => { needInt(a); needInt(b); return b < a ? raise('ValueError', 'empty range for randint()') : a + Math.floor(vm.rnd() * (b - a + 1)) }), randrange: N('randrange 1 3', (vm, a) => { const r = new Range(a.length > 1 ? needInt(a[0]) : 0, needInt(a.length > 1 ? a[1] : a[0]), needInt(a[2] ?? 1) || raise('ValueError', 'zero step for randrange()')); return r.n ? r.s + r.st * Math.floor(vm.rnd() * r.n) : raise('ValueError', 'empty range for randrange()') }), uniform: N('uniform 2 2', (vm, [a, b]) => new Flt(needNum(a) + (needNum(b) - num(a)) * vm.rnd())),
      choice: N('choice 1 1', (vm, [l]) => { const p = pool(vm, l, 1); return p.n ? p(Math.floor(vm.rnd() * p.n)) : raise('IndexError', 'cannot choose from an empty list') }), choices: N('choices 1 2 weights k', (vm, [l, w], kw) => { const k = needInt(kw.k ?? 1), p = pool(vm, l, k); w ??= kw.weights; if (!p.n) raise('IndexError', 'cannot choose from an empty list'); if (w == null) return new List(Array.from({ length: k }, () => p(Math.floor(vm.rnd() * p.n)))); const ws = vm.list(w).map(needNum), t = ws.reduce((x, y) => x + y, 0); if (ws.length !== p.n || !(t > 0)) raise('ValueError', 'the weights must match the list and add up to more than zero'); return new List(Array.from({ length: k }, () => { let u = vm.rnd() * t, i = 0; while (i < ws.length - 1 && u >= ws[i]) u -= ws[i++]; return p(i) })) }),
      sample: N('sample 1 2 k', (vm, [l, n], kw) => { const k = needInt(n ?? kw.k), p = pool(vm, l, k); if (k < 0 || k > p.n) raise('ValueError', 'the sample is larger than the list, or negative'); const m = new Map<number, number>(); return new List(Array.from({ length: k }, (_, i) => { const j = i + Math.floor(vm.rnd() * (p.n - i)), x = m.get(j) ?? j; m.set(j, m.get(i) ?? i); return p(x) })) }),
      shuffle: N('shuffle 1 1', (vm, [l]) => { if (!(l instanceof List)) raise('TypeError', `shuffle() needs a list, not ${typeName(l)}`); vm.charge(l.a.length); for (let i = l.a.length - 1; i > 0; i--) { const j = Math.floor(vm.rnd() * (i + 1));[l.a[i], l.a[j]] = [l.a[j], l.a[i]] } return null }), gauss, normalvariate: gauss, seed: N('seed 0 1', (vm, [x]) => { vm.rnd = seeded(x == null ? 0 : vm.hash(x)); return null }),
    },
    sys: {
      setrecursionlimit: N('setrecursionlimit 1 1', (vm, [n]) => { if (needInt(n) > 1000) vm.deeper = true; return null }), getrecursionlimit: N('getrecursionlimit 0 0', () => 1000), maxsize: Number.MAX_SAFE_INTEGER,
    },
    functools: {
      cmp_to_key: N('cmp_to_key 1 1', (_v, [f]) => {
        const of = (x: Val) => x instanceof Inst ? x.d.get('obj') : x, rule = (n: string, ok: (x: number) => boolean) => method(n + ' 2 2', (vm, [a, b]) => ok(Number(needNum(vm.call(f, [of(a), of(b)])))));
        const K = sysCls('K', [], { __lt__: rule('__lt__', x => x < 0), __gt__: rule('__gt__', x => x > 0), __le__: rule('__le__', x => x <= 0), __ge__: rule('__ge__', x => x >= 0), __eq__: rule('__eq__', x => x === 0) });
        return N('K 1 1', (_vm, [x]) => { const i = new Inst(K); i.d.set('obj', x); return i });
      }),
      cache: N('cache 1 1', (_v, [f]) => cached(f, null)), lru_cache: N('lru_cache 0 1 maxsize typed', (_v, [m], kw) => { if (m === undefined) m = kw.maxsize; if (m instanceof Fn || m instanceof Native || m instanceof Bound) return cached(m, 128); const max = m === undefined ? 128 : m === null ? null : Math.max(0, needInt(m)); return N('lru_cache 1 1', (_v, [f]) => cached(f, max)) }), partial,
      reduce: N('reduce 2 3', (vm, [f, v, s]) => { const a = vm.list(v); let i = 0, t = s; if (t === undefined) { if (!a.length) raise('TypeError', 'reduce() of empty iterable with no initial value'); t = a[i++] } for (; i < a.length; i++) t = vm.call(f, [t, a[i]]); return t }),
      wraps: N('wraps 1 1', (_v, [f]) => N('wraps 1 1', (_vm, [w]) => { if (w instanceof Fn) { const d = f instanceof Fn || f instanceof Native ? f.d : null; w.d = new Map([...d ?? [], ...w.d ?? [], ['__name__', nameOf(f)], ['__doc__', f instanceof Fn ? f.d?.get('__doc__') ?? f.p.doc : f instanceof Cls ? f.doc : null], ['__wrapped__', f]]) } return w })),
      total_ordering: N('total_ordering 1 1', (_v, [c]) => {
        const has = ['__lt__', '__le__', '__gt__', '__ge__'].find(n => c instanceof Cls && c.get(n) !== undefined); if (!has) raise('ValueError', 'must define at least one ordering operation: < > <= >=');
        const rule: Record<string, Record<string, (r: boolean, e: () => boolean) => boolean>> = { __lt__: { __gt__: (r, e) => !r && !e(), __le__: (r, e) => r || e(), __ge__: r => !r }, __le__: { __ge__: (r, e) => !r || e(), __lt__: (r, e) => r && !e(), __gt__: r => !r }, __gt__: { __lt__: (r, e) => !(r || e()), __ge__: (r, e) => r || e(), __le__: r => !r }, __ge__: { __le__: (r, e) => !r || e(), __gt__: (r, e) => r && !e(), __lt__: r => !r } };
        for (const [n, f] of Object.entries(rule[has!])) if (c.get(n) === undefined) c.d.set(n, method(n + ' 2 2', (vm, [a, b]) => { const r = vm.call(c.get(has!), [a, b]); return r === NOTIMPL ? r : f(vm.truth(r), () => vm.eq(a, b)) })); return c;
      }),
    },
    itertools: itertools(),
    operator: {
      add: op('add', '+'), sub: op('sub', '-'), mul: op('mul', '*'), truediv: op('truediv', '/'), floordiv: op('floordiv', '//'), mod: op('mod', '%'), pow: op('pow', '**'), and_: op('and_', '&'), or_: op('or_', '|'), xor: op('xor', '^'), lt: rel('lt', '<'), le: rel('le', '<='), gt: rel('gt', '>'), ge: rel('ge', '>='), eq: rel('eq', '=='), ne: rel('ne', '!='), neg: N('neg 1 1', (vm, [x]) => vm.bin('*', x, -1)), not_: N('not_ 1 1', (vm, [x]) => !vm.truth(x)),
      itemgetter: N('itemgetter 1 *', (_v, k) => N('itemgetter 1 1', (vm, [o]) => k.length === 1 ? vm.index(o, k[0]) : new Tuple(k.map(x => vm.index(o, x))))), attrgetter: N('attrgetter 1 *', (_v, k) => { const get = (vm: VM, o: Val, p: Val) => typeof p === 'string' ? p.split('.').reduce((x, n) => vm.attr(x, n), o) : raise('TypeError', 'attrgetter() needs names'); return N('attrgetter 1 1', (vm, [o]) => k.length === 1 ? get(vm, o, k[0]) : new Tuple(k.map(x => get(vm, o, x)))) }),
    },
    dataclasses: {
      dataclass: N('dataclass 0 1 order frozen eq repr init slots kw_only unsafe_hash', (vm, [c], kw) => c !== undefined ? dataclass(vm, c, kw) : N('dataclass 1 1', (vm, [c]) => dataclass(vm, c, kw))), FrozenInstanceError: EXC.FrozenInstanceError,
      field: N('field 0 0 default default_factory init repr compare hash kw_only', (vm, _a, kw) => { if (kw.default !== undefined && kw.default_factory !== undefined) raise('ValueError', 'cannot specify both default and default_factory'); return new Spec({ def: kw.default, fac: kw.default_factory, init: yes(vm, kw, 'init', true), repr: yes(vm, kw, 'repr', true), cmp: yes(vm, kw, 'compare', true), kw: yes(vm, kw, 'kw_only', false) }) }),
      replace: N('replace 1 1 *', (vm, [o], kw) => { const k: Kw = Object.create(null); for (const f of fieldsOf(o)) if (f.init) k[f.n] = o.d.get(f.n); return vm.call(o.c, [], Object.assign(k, kw)) }), fields: N('fields 1 1', (_v, [c]) => new Tuple(fieldsOf(c).map(f => new Host('Field', { name: f.n })))), is_dataclass: N('is_dataclass 1 1', (_v, [x]) => !!(x instanceof Cls ? x : x instanceof Inst ? x.c : null)?.fields),
      asdict: N('asdict 1 1', (vm, [o]) => { fieldsOf(o); const go = (x: Inst): Val => { const d = new Dict(); for (const f of x.c.fields!) vm.dset(d, f.n, plainData(vm, x.d.get(f.n), go)); return d }; return go(o) }), astuple: N('astuple 1 1', (vm, [o]) => { fieldsOf(o); const go = (x: Inst): Val => new Tuple(x.c.fields!.map((f: Field) => plainData(vm, x.d.get(f.n), go))); return go(o) }),
    },
    enum: { Enum: ENUM, auto: N('auto 0 0', () => new Only('auto')), unique: N('unique 1 1', (_v, [c]) => c) },
    abc: { ABC, ABCMeta: ABC, abstractmethod, abstractproperty: N('abstractproperty 1 1', (_v, [f]) => { ABSTRACT.add(f); return new Prop(f) }) },
    copy: { copy: N('copy 1 1', (vm, [x]) => shallow(vm, x)), deepcopy: N('deepcopy 1 1', (vm, [x]) => deep(vm, x, new Map())) },
    string: { ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz', ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ascii_letters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', punctuation: '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~' },
    typing: { NamedTuple: NAMEDTUPLE, TYPE_CHECKING: false, cast: N('cast 2 2', (_v, [, x]) => x), NewType: N('NewType 2 2', (_v, [n]) => N(String(n) + ' 1 1', (_vm, [x]) => x)) },
    'collections.abc': {}, __future__: {},
  };
};
const whole = (n: number) => Number.isFinite(n) ? int(n) : raise(n === n ? 'OverflowError' : 'ValueError', `cannot convert float ${n === n ? 'infinity' : 'NaN'} to integer`);
let made: Record<string, Mod> | null = null;
/** Built once, on first use. They are shared by every run, so nothing in them may change. */
export const nativeMod = (n: string): Mod | null => { made ??= Object.fromEntries(Object.entries(mods()).map(([k, g]) => [k, new Mod(k, new Map(Object.entries(g)), k === 'typing' || k === 'collections.abc' || k === '__future__')])); return Object.hasOwn(made, n) ? made[n] : null };

// Same algorithm as CPython, in Python, so its cost is counted honestly.
export const PY_MODS: Record<string, string> = {
  heapq: `
def merge(*iterables, key=None, reverse=False):
    if reverse:
        raise ValueError('merge() here only goes from small to large')
    heap = []
    for i, it in enumerate(iterables):
        it = iter(it)
        for v in it:
            heappush(heap, [v if key is None else key(v), i, v, it])
            break
    while heap:
        top = heap[0]
        v = top[2]
        for n in top[3]:
            heapreplace(heap, [n if key is None else key(n), top[1], n, top[3]])
            break
        else:
            heappop(heap)
        yield v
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
def bisect_left(a, x, lo=0, hi=None, *, key=None):
    if hi is None:
        hi = len(a)
    if key is None:
        while lo < hi:
            m = (lo + hi) // 2
            if a[m] < x:
                lo = m + 1
            else:
                hi = m
        return lo
    while lo < hi:
        m = (lo + hi) // 2
        if key(a[m]) < x:
            lo = m + 1
        else:
            hi = m
    return lo
def bisect_right(a, x, lo=0, hi=None, *, key=None):
    if hi is None:
        hi = len(a)
    if key is None:
        while lo < hi:
            m = (lo + hi) // 2
            if x < a[m]:
                hi = m
            else:
                lo = m + 1
        return lo
    while lo < hi:
        m = (lo + hi) // 2
        if x < key(a[m]):
            hi = m
        else:
            lo = m + 1
    return lo
bisect = bisect_right
def insort_right(a, x, *, key=None):
    a.insert(bisect_right(a, x if key is None else key(x), key=key), x)
def insort_left(a, x, *, key=None):
    a.insert(bisect_left(a, x if key is None else key(x), key=key), x)
insort = insort_right
`, contextlib: `
class _Ctx:
    def __init__(self, g):
        self.g = g
    def __enter__(self):
        return next(self.g)
    def __exit__(self, kind, err, trace):
        if err is None:
            next(self.g, None)
            return False
        try:
            self.g.throw(err)
        except StopIteration:
            return True
        except Exception as e:
            if e is err:
                return False
            raise
        raise RuntimeError("the generator did not stop after its yield")
def contextmanager(f):
    def make(*a, **k):
        return _Ctx(f(*a, **k))
    return make
class suppress:
    def __init__(self, *kinds):
        self.kinds = kinds
    def __enter__(self):
        return None
    def __exit__(self, kind, err, trace):
        return kind is not None and issubclass(kind, self.kinds)
`};
