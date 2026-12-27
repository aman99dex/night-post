// Runs bytecode one step at a time. "now" is game time in ticks. Only touching data and acting on the world costs ticks.
import { compile, O, type Proto } from './compile.ts';
import { BIGLIST, big, Bound, ClassM, Cls, Deque, Dict, DONE, ELLIPSIS, EXC, Flt, Fn, Gen, half, Halt, Hint, Host, HOSTILE, Inst, int, isNum, isWide, Iter, List, Mod, Native, needInt, NOKW, NOTIMPL, num, OBJECT, Only, PSet, Prop, PyErr, raise, Range, RECORD, Row, Slice, Spread, Static, strHash, Super, Tuple, typeName, View, WORD, YIELDED, fstr, type Env, type Frame, type Kw, type Val } from './vals.ts';
import { ABC, ABSTRACT, BUILTINS, ENUM, FREE, M, NAMEDTUPLE, OBJM, own, tableOf, typeOf, type Meth } from './lib.ts';
import { nativeMod, PY_MODS } from './mods.ts';
export * from './vals.ts';
export { BUILTINS, M } from './lib.ts';
const flat = (x: Val[]) => x.flatMap(y => y instanceof Spread ? y.a : [y]);
/** Where an exception was first raised, so that raising it again keeps the line. */
const FIRST = new WeakMap<Inst, PyErr>();
const DUNDER: Record<string, [string, string, string]> = Object.fromEntries(Object.entries({ '+': 'add', '-': 'sub', '*': 'mul', '/': 'truediv', '//': 'floordiv', '%': 'mod', '**': 'pow', '&': 'and', '|': 'or', '^': 'xor', '<<': 'lshift', '>>': 'rshift' }).map(([k, n]) => [k, [`__${n}__`, `__r${n}__`, `__i${n}__`]]));
const COMPARE: Record<string, [string, string]> = { '<': ['__lt__', '__gt__'], '>': ['__gt__', '__lt__'], '<=': ['__le__', '__ge__'], '>=': ['__ge__', '__le__'] };
const FLIP: Record<string, string> = { '-': '__neg__', '+': '__pos__', '~': '__invert__' };
const isSeq = (x: Val, y: Val) => (x instanceof List && y instanceof List) || (x instanceof Tuple && y instanceof Tuple) || (x instanceof Deque && y instanceof Deque);
/** Keys of objects with their own __hash__ are kept as \1hash:n, where n counts objects that share a hash. */
const isSlot = (k: any) => typeof k === 'string' && k.charCodeAt(0) === 1;

export class VM {
  deeper = false; now = 0; steps = 0; idle = 0; line = 1; file = 'main'; fr: Frame[] = []; done = false; out: string[] = [];
  g = new Map<string, Val>(); mods = new Map<string, Mod>(); src: Record<string, string>; natives: Record<string, Val>; locked: Record<string, string> = {};
  heat = new Map<number, number>(); limit = Infinity; onLimit: () => never = () => { throw new Halt('dawn') }; outLines = 0; rnd: () => number = () => 0; private depth = 0; private ret: Val = null; private seen = 0; private tail = '';
  /** Called around every function of the game world, so that the world can catch up and end the wave at an exact tick. */
  before: () => void = () => { }; after: () => void = () => { };
  /** The last line of the player's file that ran, for blame when only driver code is running. */
  last = 0; private oids = new WeakMap<object, number>(); private ids = 0;
  constructor(src: string, natives: Record<string, Val> = {}, lib: Record<string, string> = {}, driver = '') {
    this.natives = natives; this.src = lib; this.g.set('__name__', '__main__'); const p = compile(src);
    if (driver) { const d = compile(driver, 'driver'); this.fr.push(this.frame(d, this.g)) } // the driver runs after the player's file
    this.fr.push(this.frame(p, this.g));
  }
  private frame(p: Proto, g: Map<string, Val>, env: Env = { v: [], up: null }): Frame { return { p, pc: 0, st: [], env, g, tr: null, ex: null, self: null, cls: null } }
  /** Time passes but no work is done, so no line is blamed for it. */
  sleep(n: number) { this.now += n; this.idle = 0; if (this.now > this.limit) this.onLimit() }
  /** Work done inside lib.py or a module counts against the line of the main file that called it. */
  mainLine() { if (this.file === 'main') return this.line; for (let i = this.fr.length - 1; i >= 0; i--) { const f = this.fr[i]; if (f.p.file === 'main') return f.p.lines[f.pc - 1] } return 0 }
  /** The line to blame: the player's line at work now, or the last one that ran if only driver code is running. */
  blameLine() { return this.mainLine() || this.last }
  charge(n: number) { if (!n) return; this.now += n; this.idle = 0; const l = this.mainLine(); if (l) this.heat.set(l, (this.heat.get(l) || 0) + n); if (this.now > this.limit) this.onLimit() }

  /** Run until game time reaches `until` or about `max` steps were used. */
  run(until = Infinity, max = Infinity): 'time' | 'steps' | 'done' {
    if (this.done) return 'done'; const end = this.steps + max;
    for (; ;) { const r = this.exec(0, until, end); if (r === 'done') { this.done = true; this.flush(); return r } return r as any }
  }
  call(f: Val, a: Val[], kw: Kw = NOKW): Val {
    if (f instanceof Native) return this.native(f, a, kw);
    const b = this.fr.length, r = this.enter(f, a, kw); if (this.fr.length === b) return r;
    const l = this.line, fl = this.file; this.nest(); try { return this.exec(b, Infinity, Infinity) } finally { this.depth--; this.fr.length = b; this.line = l; this.file = fl }
  }
  private native(f: Native, a: Val[], kw: Kw): Val {
    if (a.length < f.lo || a.length > f.hi) this.count(f.name, f.lo, f.hi, a.length);
    if (kw !== NOKW) this.names(f.name, f.kws ?? (f.fn.length < 3 ? [] : null), kw);
    if (f.pure) return f.fn(this, a, kw); this.before(); const r = f.fn(this, a, kw); this.after(); return r;
  }
  private count(n: string, lo: number, hi: number, got: number): never { const w = lo === hi ? String(lo) : hi === Infinity ? `at least ${lo}` : got < lo ? `at least ${lo}` : `at most ${hi}`; return raise('TypeError', `${n}() takes ${w} argument${w.endsWith(' 1') || w === '1' ? '' : 's'}, but ${got} ${got === 1 ? 'was' : 'were'} given`) }
  private names(n: string, ok: string[] | null, kw: Kw) { if (ok) for (const k in kw) if (!ok.includes(k)) raise('TypeError', `${n}() got an unexpected keyword argument '${k}'${ok.length ? `. It knows: ${ok.join(', ')}` : ''}`) }
  /** A method of a builtin type. Work on a long text costs one tick a character. */
  meth(m: Meth, o: Val, n: string, a: Val[], kw: Kw): Val {
    if (a.length < m.lo! || a.length > m.hi!) this.count(n, m.lo!, m.hi!, a.length); if (kw !== NOKW) this.names(n, m.kws!, kw);
    if (typeof o === 'string' && o.length > WORD && !FREE.has(n)) this.charge(o.length); return m(this, o, a, kw);
  }
  private nest() { if (++this.depth > 200) { this.depth--; raise('RecursionError', 'functions are calling each other too deeply') } }
  /** Either returns a value at once (natives) or pushes a frame. */
  private enter(f: Val, a: Val[], kw: Kw): Val {
    if (f instanceof Fn) {
      const p = f.p, v: Val[] = new Array(p.names.length), np = p.np, all = np + p.nk;
      if (a.length > np && p.star < 0) raise('TypeError', `${p.name}() takes ${np} argument${np === 1 ? '' : 's'} but ${a.length} were given`);
      for (let i = 0; i < np; i++) if (i < a.length) v[i] = a[i];
      if (p.star >= 0) v[p.star] = new Tuple(a.slice(np)); if (p.dstar >= 0) v[p.dstar] = new Dict();
      if (kw !== NOKW) for (const k in kw) { const i = p.names.indexOf(k); if (i < 0 || i >= all) { if (p.dstar < 0) raise('TypeError', `${p.name}() has no argument called '${k}'`); this.dset(v[p.dstar], k, kw[k]); continue } if (v[i] !== undefined) raise('TypeError', `${p.name}() got '${k}' twice`); v[i] = kw[k] }
      for (let i = 0; i < np; i++) if (v[i] === undefined) { const d = i - (np - p.nd); if (d < 0) raise('TypeError', `${p.name}() is missing the argument '${p.names[i]}'`); v[i] = f.defs[d] }
      for (let i = np; i < all; i++) if (v[i] === undefined) { const d = p.kd[i - np]; if (d < 0) raise('TypeError', `${p.name}() is missing the argument '${p.names[i]}', which must be given by name`); v[i] = f.defs[d] }
      const fr = this.frame(p, f.g, { v, up: f.env });
      if (p.gen) return new Gen(fr);
      if (this.fr.length >= 1000) raise('RecursionError', 'maximum recursion depth exceeded' + (this.deeper ? '. This game stays at 1,000 calls inside each other, whatever sys.setrecursionlimit says' : '')); this.fr.push(fr); return undefined;
    }
    if (f instanceof Native) return this.native(f, a, kw);
    if (f instanceof Bound) return this.enter(f.f, [f.self, ...a], kw);
    if (f instanceof Cls) return this.make(f, a, kw);
    if (f instanceof Hint) return a.length && typeof a[0] !== 'string' ? a[0] : f;
    if (f instanceof Static) return this.enter(f.f, a, kw);
    if (f instanceof Inst && f.c.get('__call__') !== undefined) return this.enter(f.c.get('__call__'), [f, ...a], kw);
    return raise('TypeError', `'${typeName(f)}' object is not callable`);
  }
  private make(f: Cls, a: Val[], kw: Kw): Val {
    if (f.members) { if (!a.length) raise('TypeError', `${f.name}() needs a value`); return f.members.find(m => m === a[0] || this.eq(m.d.get('value'), a[0])) ?? raise('ValueError', `${this.repr(a[0])} is not a valid ${f.name}`) }
    if (f.row) { const n = f.row; if (a.length > n.length) this.count(f.name, n.length, n.length, a.length); if (kw !== NOKW) this.names(f.name, n, kw); return new Row(n.map((k, i) => { const x = i < a.length ? a[i] : kw[k] ?? f.d.get('_def_' + k); return x === undefined ? raise('TypeError', `${f.name}() is missing the argument '${k}'`) : x }), f) }
    if (f.abs.length) raise('TypeError', `cannot make a ${f.name}: it still has to define ${f.abs.join(', ')}`);
    let o: Inst; const nw = f.get('__new__'); if (nw !== undefined) { o = this.call(nw instanceof Static ? nw.f : nw, [f, ...a], kw); if (!(o instanceof Inst) || !o.c.mro.includes(f)) return o } else o = new Inst(f);
    if (f.exc) o.d.set('args', new Tuple(a)); const init = f.get('__init__');
    if (init !== undefined) { const b = this.fr.length; this.enter(init, [o, ...a], kw); if (this.fr.length > b) { this.fr[b].self = o; return undefined } } else if ((a.length || kw !== NOKW) && !f.exc && nw === undefined) raise('TypeError', `${f.name}() takes no arguments`);
    return o;
  }
  /** Turns the finished body of a class statement into a class. */
  private finish(c: Cls, p: Proto, v: Val[]): Cls {
    p.names.forEach((n, i) => { if (n[0] !== '.' && v[i] !== undefined) c.d.set(n.startsWith('__') && !n.endsWith('__') ? '_' + c.name.replace(/^_+/, '') + n : n, v[i]) });
    v[p.cls] = c; c.ann = p.ann; c.doc = p.doc; const isAbs = (x: Val): boolean => ABSTRACT.has(x) || (x instanceof Prop ? isAbs(x.get) : (x instanceof Static || x instanceof ClassM) && isAbs(x.f));
    if (c.mro.includes(ABC)) c.abs = [...new Set(c.mro.flatMap(k => [...k.d.keys()]))].filter(n => isAbs(c.get(n)));
    if (c.mro.includes(ENUM)) this.enum(c); if (c.bases.includes(NAMEDTUPLE)) { c.row = p.ann; for (const n of p.ann) if (c.d.has(n)) { c.d.set('_def_' + n, c.d.get(n)); c.d.delete(n) } } else if (c.bases.some(b => b.row)) c.row = c.bases.find(b => b.row)!.row;
    c.frozen = c.bases.some(b => b.frozen); c.guard ||= c.frozen || c.mro.some(k => k.d.has('__setattr__') || [...k.d.values()].some(x => x instanceof Prop)); return c;
  }
  private enum(c: Cls) {
    let top = 0; const all: Inst[] = []; for (const [n, x] of [...c.d]) {
      if (n[0] === '_' || x instanceof Fn || x instanceof Native || x instanceof Prop || x instanceof Static || x instanceof ClassM || x instanceof Cls) continue;
      const val = x instanceof Only && x.name === 'auto' ? top + 1 : x; if (typeof val === 'number') top = Math.max(top, val); const same = all.find(m => this.eq(m.d.get('value'), val)); if (same) { c.d.set(n, same); continue }
      const m = new Inst(c); m.d.set('name', n); m.d.set('value', val); const init = c.get('__init__'); if (init !== undefined) this.call(init, [m, ...(val instanceof Tuple ? val.a : [val])]); c.d.set(n, m); all.push(m);
    }
    if (all.length) { c.members = all; c.guard = true }
  }
  /** Runs a generator to its next yield. `val` is what the paused yield gives back, `err` is raised there instead. */
  resume(g: Gen, val: Val = null, err?: PyErr): Val {
    if (g.done) { g.ret = null; if (err) throw err; return DONE } if (g.busy) raise('ValueError', 'generator already executing');
    if (val !== null) { if (!g.fr.pc) raise('TypeError', "can't send non-None value to a just-started generator"); g.fr.st[g.fr.st.length - 1] = val }
    const b = this.fr.length; this.nest(); this.fr.push(g.fr); g.busy = true; const l = this.line, fl = this.file;
    try { const r = this.exec(b, Infinity, Infinity, true, err); if (r === YIELDED) return g.fr.st.pop(); g.done = true; g.ret = this.ret; return DONE }
    catch (e) { g.done = true; if (e instanceof PyErr && e.v.c === EXC.StopIteration && e !== err) return raise('RuntimeError', 'generator raised StopIteration'); throw e } finally { g.busy = false; this.depth--; this.fr.length = b; this.line = l; this.file = fl }
  }

  private exec(base: number, until: number, maxSteps: number, gen = false, err?: PyErr): Val {
    const nested = base > 0 || gen;
    outer: for (; ;) {
      let f = this.fr[this.fr.length - 1];
      try {
        let { ops, args, lines } = f.p, st = f.st, v = f.env.v; this.file = f.p.file;
        if (err) { // generator.throw(): the error appears at the paused yield, or goes further in if that yield came from another generator
          const e = err, it = st[st.length - 2] as Iter; err = undefined; this.line = lines[Math.max(0, f.pc - 1)];
          if (ops[f.pc] === O.YF && it?.g && !it.g.done) { const x = this.resume(it.g, null, e); if (x !== DONE) { st[st.length - 1] = null; st.push(x); this.fr.pop(); return YIELDED } st.length -= 2; st.push(it.g.ret); f.pc++ } else throw e;
        }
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
            case O.BIN: { const y = st.pop(), x = st.pop(); if (typeof x === 'number' && typeof y === 'number') { if (a === '+') { st.push(int(x + y)); break } if (a === '-') { st.push(int(x - y)); break } if (a === '*') { st.push(int(x * y)); break } } else if (x instanceof Flt && y instanceof Flt) { if (a === '+') { st.push(new Flt(x.f + y.f)); break } if (a === '-') { st.push(new Flt(x.f - y.f)); break } if (a === '*') { st.push(new Flt(x.f * y.f)); break } } st.push(this.bin(a, x, y)); break }
            case O.AUG: {
              const y = st.pop(), x = st.pop(); if (typeof x === 'number') { st.push(this.bin(a, x, y)); break }
              if (a === '+' && x instanceof List) { const n = this.list(y); if (x.a.length + n.length > BIGLIST) raise('MemoryError', 'that list is too big'); for (const q of n) x.a.push(q); if (y instanceof List) this.charge(n.length); st.push(x) }
              else if (x instanceof PSet && !x.fz && y instanceof PSet && '|&-^'.includes(a)) { if (a === '|' || a === '-') { this.charge(y.m.size); for (const q of [...y.m.values()]) if (a === '|') this.sadd(x, q); else x.m.delete(this.key(q, x.m)) } else x.m = (this.bin(a, x, y) as PSet).m; st.push(x) }
              else if (a === '|' && x instanceof Dict && y instanceof Dict) { M.dict.update(this, x, [y], NOKW); st.push(x) } else if (a === '+' && x instanceof Deque) { M.deque.extend(this, x, [y], NOKW); st.push(x) }
              else { let r: Val; if (x instanceof Inst) r = this.dunder(DUNDER[a][2], x, y); st.push(r !== undefined ? r : this.bin(a, x, y)) } break;
            }
            case O.CMP: { const y = st.pop(), x = st.pop(); st.push(typeof x === 'number' && typeof y === 'number' && a.length < 3 && a[0] !== 'i' ? (a === '<' ? x < y : a === '>' ? x > y : a === '<=' ? x <= y : a === '>=' ? x >= y : a === '==' ? x === y : x !== y) : this.cmp(a, x, y)); break }
            case O.NOT: st.push(!this.truth(st.pop())); break;
            case O.UN: { const x = st.pop(); if (!isNum(x)) { const m = x instanceof Inst ? x.c.get(FLIP[a]) : undefined; if (m !== undefined) { st.push(this.call(m, [x])); break } raise('TypeError', `bad operand for unary ${a}: '${typeName(x)}'`) } st.push(x instanceof Flt ? (a === '-' ? new Flt(-x.f) : a === '+' ? x : raise('TypeError', "bad operand for unary ~: 'float'")) : int(a === '-' ? -x : a === '+' ? +x : -x - 1)); break }
            case O.JMP: f.pc = a; break;
            case O.JF: if (!this.truth(st.pop())) f.pc = a; break;
            case O.JFK: if (!this.truth(st[st.length - 1])) f.pc = a; else st.pop(); break;
            case O.JTK: if (this.truth(st[st.length - 1])) f.pc = a; else st.pop(); break;
            case O.ATTR: {
              const o = st.pop(); if (o instanceof Inst) { const x = o.d.get(a); if (x !== undefined) { st.push(x); break } const m = o.c.get(a); if (m instanceof Prop) { const r = this.enter(m.get, [o], NOKW); if (r !== undefined) st.push(r); else if (this.fr[this.fr.length - 1] === f) st.push(null); else continue outer; break } }
              st.push(this.attr(o, a)); break;
            }
            case O.SETATTR: { const o = st.pop(), x = st.pop(); if (o instanceof Inst && !o.c.guard) o.d.set(a, x); else this.setattr(o, a, x); break }
            case O.DELATTR: { const o = st.pop(); if (o instanceof Inst && o.c.frozen) raise('FrozenInstanceError', `cannot delete field '${a}'`); if (!(o instanceof Inst || (o instanceof Cls && !o.sys)) || !o.d.delete(a)) raise('AttributeError', a); break }
            case O.INDEX: { const i = st.pop(); st.push(this.index(st.pop(), i)); break }
            case O.SETINDEX: { const i = st.pop(), o = st.pop(); this.setIndex(o, i, st.pop()); break }
            case O.DELINDEX: { const i = st.pop(), o = st.pop(); if (o instanceof Dict) { this.charge(this.width(i)); if (!o.m.delete(this.key(i, o.m))) raise('KeyError', i) } else if (o instanceof Inst && o.c.get('__delitem__') !== undefined) this.call(o.c.get('__delitem__'), [o, i]); else if (o instanceof List && i instanceof Slice) { const [lo, hi, s] = this.slice(i, o.a.length); if (s !== 1) raise('ValueError', 'deleting with a step is not supported here'); this.charge(1 + Math.ceil((o.a.length - lo) / 32)); o.a.splice(lo, Math.max(0, hi - lo)) } else if (o instanceof List) M.list.pop(this, o, [i], NOKW); else raise('TypeError', `cannot delete items from '${typeName(o)}'`); break }
            case O.SLICE: { const s = st.pop(), h = st.pop(); st.push(new Slice(st.pop(), h, s)); break }
            case O.SPREAD: st.push(new Spread(this.list(st.pop()))); break;
            case O.CALL: case O.CALLM: {
              const kwn: string[] = a[1]; let kw = NOKW; if (kwn.length) kw = this.keywords(kwn, st.splice(st.length - kwn.length));
              const n: number = a[0]; let av: Val[] = new Array(n); for (let i = n - 1; i >= 0; i--) av[i] = st.pop(); if (a[2]) av = flat(av);
              let r: Val; const o = st.pop();
              if (ops[pc] === O.CALLM) {
                const nm: string = a[3];
                if (o instanceof Inst) { let x = o.d.get(nm); if (x === undefined) { x = o.c.get(nm); if (x instanceof Fn) av.unshift(o); else x = this.attr(o, nm) } r = this.enter(x, av, kw) }
                else { const t = tableOf(o); r = t && !(o instanceof Row) && Object.hasOwn(t, nm) ? this.meth(t[nm], o, nm, av, kw) : this.enter(this.attr(o, nm), av, kw) }
              } else r = this.enter(o, av, kw);
              if (r === undefined) { if (this.fr[this.fr.length - 1] === f) { st.push(null); break } continue outer } st.push(r); break;
            }
            case O.RET: {
              let r = st.pop(); this.fr.pop(); if (f.self) r = f.self; if (this.file === 'main') this.last = this.line;
              if (f.cls) r = this.finish(f.cls, f.p, v);
              if (this.fr.length === base) { if (gen) { this.ret = r; return DONE } return base === 0 ? 'done' : r }
              this.file = this.fr[this.fr.length - 1].p.file; const up = this.fr[this.fr.length - 1]; if (f.p.name !== '<main>') up.st.push(r); else if (f.p.file !== 'main' && f.p.file !== 'driver') up.st.push(this.mods.get(f.p.file)); continue outer;
            }
            case O.YIELD: { const x = st.pop(); st.push(null, x); this.fr.pop(); if (this.file === 'main') this.last = this.line; return YIELDED }
            case O.YF: { const sent = st.pop(), it = st[st.length - 1] as Iter, x = it.g && sent !== null ? this.resume(it.g, sent) : it.nx(); if (x === DONE) { st.pop(); st.push(it.g ? it.g.ret : null); break } f.pc = pc; st.push(null, x); this.fr.pop(); return YIELDED }
            case O.ITER: st.push(this.iter(st.pop())); break;
            case O.NEXT: { const x = (st[st.length - 1] as Iter).nx(); if (x === DONE) { st.pop(); f.pc = a } else st.push(x); break }
            case O.LIST: case O.TUPLE: case O.SET: { let x = a[0] ? st.splice(st.length - a[0]) : []; if (a[1]) x = flat(x); st.push(ops[pc] === O.LIST ? new List(x) : ops[pc] === O.TUPLE ? new Tuple(x) : this.mkset(x)); break }
            case O.DICT: { const x = a ? st.splice(st.length - a) : [], d = new Dict(); for (let i = 0; i < x.length; i += 2) if (x[i] instanceof Spread) for (const [k, q] of x[i].a) this.dset(d, k, q); else this.dset(d, x[i], x[i + 1]); st.push(d); break }
            case O.MAPS: { const d = st.pop(); if (!(d instanceof Dict)) raise('TypeError', `** needs a dict, not ${typeName(d)}`); this.charge(d.m.size); st.push(new Spread([...d.m.values()]), null); break }
            case O.ACC: { const q = v[a[1]]; if (a[0] === 'List') { if (q.a.length >= BIGLIST) raise('MemoryError', 'that list is too big'); q.a.push(st.pop()) } else if (a[0] === 'Set') this.sadd(q, st.pop()); else { const y = st.pop(); this.dset(q, st.pop(), y) } break }
            case O.FSTR: { const x = a ? st.splice(st.length - a) : []; st.push(this.cap(x.join(''))); break }
            case O.FMT: { const s = a[1] ? st.pop() : ''; let x = st.pop(); if (a[0] || !(typeof x === 'string' || isNum(x))) { if (a[0] || !(x instanceof Inst) || x.c.get('__format__') === undefined) x = this.text(x, a[0] === 'r') } st.push(this.format(x, s)); break }
            case O.UNPACK: { const [n, star] = a, x = this.list(st.pop()); if (star < 0) { if (x.length !== n) raise('ValueError', x.length > n ? `too many values to unpack (expected ${n})` : `not enough values to unpack (expected ${n}, got ${x.length})`); for (let i = n - 1; i >= 0; i--) st.push(x[i]) } else { if (x.length < n - 1) raise('ValueError', 'not enough values to unpack'); const after = n - 1 - star, mid = x.slice(star, x.length - after); const all = [...x.slice(0, star), new List(mid), ...x.slice(x.length - after)]; for (let i = n - 1; i >= 0; i--) st.push(all[i]) } break }
            case O.FUNC: st.push(new Fn(a[0], f.p.name === '<main>' ? null : f.env, a[1] ? st.splice(st.length - a[1]) : [], f.g)); break;
            case O.CLASS: {
              const b = (a[1] ? st.splice(st.length - a[1]) : []).filter((x: Val) => !(x instanceof Hint) && x !== OBJECT); for (const x of b) if (!(x instanceof Cls)) raise('TypeError', x instanceof Native && x.ty ? `extending ${x.name} is not supported here. Keep one inside your class instead` : `a class can only extend another class, not ${typeName(x)}`); else if (x.members) raise('TypeError', `${x.name} already has members, so it cannot be extended`);
              const fr = this.frame(a[0], f.g, { v: [], up: f.p.name === '<main>' ? null : f.env }); fr.cls = new Cls(a[0].name, b, new Map()); this.fr.push(fr); continue outer;
            }
            case O.SUPER: { const o = st.pop(); st.push(new Super(st.pop(), o)); break }
            case O.TRY: (f.tr ??= []).push([a, st.length, f.ex ? f.ex.length : 0]); break;
            case O.ENDTRY: f.tr!.pop(); break;
            case O.PUSHEX: (f.ex ??= []).push(st[st.length - 1]); break;
            case O.POPEX: f.ex!.pop(); break;
            case O.WITH: { const o = st[st.length - 1], ok = (n: string) => o instanceof Inst ? o.c.get(n) !== undefined : o instanceof Host && Object.hasOwn(o.at, n); if (!ok('__enter__') || !ok('__exit__')) raise('TypeError', `"with" needs an object that has __enter__ and __exit__, not ${typeName(o)}`); break }
            case O.EXARGS: { const e = f.ex![f.ex!.length - 1]; st.push(e.c, e, null); break }
            case O.RAISE: {
              if (a === 3) { const x = st.pop(); throw FIRST.get(x) ?? new PyErr(x) }
              if (a === 0) { for (let i = this.fr.length - 1; i >= 0; i--) { const e = this.fr[i].ex; if (e?.length) throw FIRST.get(e[e.length - 1]) ?? new PyErr(e[e.length - 1]) } raise('RuntimeError', 'nothing to raise again: a plain "raise" only works inside except') }
              const from = a === 2 ? st.pop() : undefined; let x = st.pop(); if (x instanceof Cls) x = this.call(x, []); if (!(x instanceof Inst) || !x.c.exc) raise('TypeError', 'you can only raise exceptions'); if (from !== undefined) x.d.set('__cause__', from); throw new PyErr(x);
            }
            case O.MATCH: { const c = st.pop(), e = st.pop() as Inst; st.push((c instanceof Tuple ? c.a : [c]).some((k: Val) => k instanceof Cls ? e.c.mro.includes(k) : raise('TypeError', 'except needs an exception class'))); break }
            case O.IMPORT: { const m = this.module(a); if (m) { st.push(m); break } continue outer }
            case O.FROM: { if (a === null) { for (const [k, x] of (st.pop() as Mod).g) if (k[0] !== '_' && k[0] !== '.') f.g.set(k, x); break } const m = st.pop() as Mod, x = m.g.get(a) ?? (m.any ? new Hint(a) : undefined); if (x === undefined) raise('ImportError', `cannot import '${a}' from '${m.name}'`); st.push(x); break }
            case O.DEL: if (typeof a === 'string') { if (!f.g.delete(a)) raise('NameError', `name '${a}' is not defined`) } else { let e = f.env; for (let i = a[0]; i > 0; i--) e = e.up!; e.v[a[1]] = undefined } break;
            default: throw new Error('bad op ' + ops[pc]);
          }
        }
      } catch (e: any) {
        if (e instanceof RangeError && /call stack/i.test(e.message)) { try { raise('RecursionError', 'maximum recursion depth exceeded') } catch (x) { e = x } }
        if (!(e instanceof PyErr)) throw e; if (this.file === 'main') this.last = this.line; if (!e.line) { e.line = this.line; e.file = this.file }
        for (; ;) { const t = this.fr[this.fr.length - 1]; if (!t || this.fr.length <= base) throw e; const h = t.tr?.pop(); if (h) { t.pc = h[0]; t.st.length = h[1]; if (t.ex) t.ex.length = h[2]; t.st.push(e.v); FIRST.set(e.v, e); break } this.fr.pop() }
      }
    }
  }
  near(n: string, g: Map<string, Val>) { const all = [...g.keys(), ...Object.keys(this.natives), ...Object.keys(BUILTINS)]; const d = (a: string, b: string) => { const m = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length] }; const c = all.filter(x => !/^[._]/.test(x) && Math.abs(x.length - n.length) < 3 && d(x, n) <= (n.length > 4 ? 2 : 1)).sort((x, y) => d(x, n) - d(y, n))[0]; return c ? `. Did you mean '${c}'?` : '' }
  module(n: string): Mod | null {
    if (Object.hasOwn(this.locked, n)) raise('ImportError', this.locked[n]); const m = this.mods.get(n); if (m) return m;
    const nm = nativeMod(n); if (nm) { this.mods.set(n, nm); return nm }
    const s = Object.hasOwn(this.src, n) ? this.src[n] : Object.hasOwn(PY_MODS, n) ? PY_MODS[n] : undefined; if (s === undefined) return raise('ImportError', `there is no module called '${n}' in this game`);
    const x = new Mod(n, new Map([['__name__', n]])); this.mods.set(n, x); this.fr.push(this.frame(compile(s, n), x.g)); return null;
  }
  truth(v: Val): boolean { if (typeof v === 'boolean') return v; if (v === null) return false; if (typeof v === 'number') return v !== 0; if (typeof v === 'string') return v !== ''; if (v instanceof Flt) return v.f !== 0; if (v instanceof List || v instanceof Tuple || v instanceof Deque) return v.a.length > 0; if (v instanceof Dict || v instanceof PSet) return v.m.size > 0; if (v instanceof Range) return v.n > 0; if (v instanceof Inst) { for (const n of ['__bool__', '__len__']) { const m = v.c.get(n); if (m !== undefined) return this.truth(this.call(m, [v])) } } return true }
  cap(s: string) { return s.length > HOSTILE ? raise('MemoryError', 'that text is too long') : s }
  /** Calls x.n(y). Gives undefined if x has no such method or it answered NotImplemented. */
  private dunder(n: string, x: Val, y: Val): Val { if (x instanceof Inst) { const m = x.c.get(n); if (m !== undefined) { const r = this.call(m, [x, y]); return r === NOTIMPL ? undefined : r } } return undefined }
  private keywords(n: string[], v: Val[]): Kw {
    const kw: Kw = Object.create(null), put = (k: Val, x: Val) => { if (typeof k !== 'string') raise('TypeError', 'keywords must be strings'); if (k in kw) raise('TypeError', `the argument '${k}' was given twice`); kw[k] = x };
    n.forEach((k, i) => { if (k !== '**') put(k, v[i]); else { if (!(v[i] instanceof Dict)) raise('TypeError', `** needs a dict, not ${typeName(v[i])}`); this.charge(v[i].m.size > RECORD ? v[i].m.size : 0); for (const [q, x] of v[i].m.values()) put(q, x) } }); return kw;
  }
  /** What looking at one key or item costs: 1, or its length if it is a long tuple. */
  width(k: Val) { return typeof k === 'object' && isWide(k) ? k.a.length : k instanceof PSet && k.m.size > RECORD ? k.m.size : 1 }
  oid(o: object): number { let i = this.oids.get(o); if (i === undefined) this.oids.set(o, i = ++this.ids); return i }
  /** The Map key for a Python value. Equal values must give the same key, so objects with their own __hash__ are looked up in `m` first. */
  key(v: Val, m: Map<any, any>): any { if (typeof v === 'string' || typeof v === 'number' || v === null) return v; const k = this.plain(v); return k === undefined ? this.slot(v, m) : k }
  /** The key as far as it can be known without asking the player's __hash__; undefined if it must be asked. */
  private plain(v: Val): any {
    if (typeof v === 'boolean') return +v; if (v instanceof Flt) return v.f;
    if (v instanceof Tuple) { let s = '\0('; for (let i = 0; i < v.a.length; i++) { const x = v.a[i], k = typeof x === 'number' || typeof x === 'string' || x === null ? x : this.plain(x); if (k === undefined) return undefined; s += (i ? ',' : '') + (typeof k === 'number' ? 'n' + (k === 0 ? 0 : k) : typeof k === 'string' ? 's' + k.length + ':' + k : k === null ? 'N' : 'o' + this.oid(k)) } return s + ')' }
    if (v instanceof PSet && v.fz) { if ([...v.m.keys()].some(isSlot)) return undefined; return '\0{' + [...v.m.keys()].map(k => typeof k === 'object' && k !== null || typeof k === 'function' ? 'o' + this.oid(k) : typeof k === 'string' ? 's' + k.length + ':' + k : 'n' + k).sort().join(',') + '}' }
    if (v instanceof List || v instanceof Dict || v instanceof PSet || v instanceof Deque) return raise('TypeError', `unhashable type: '${typeName(v)}'`);
    if (v instanceof Bound) return `\0b${this.oid(v.self ?? OBJECT)}.${this.oid(v.f)}`;
    if (v instanceof Inst) { const h = this.hashKind(v.c); return h === 0 ? v : h === 1 ? undefined : raise('TypeError', `unhashable type: '${v.c.name}'. A class with its own __eq__ needs a __hash__ too before it can be a key`) }
    return v;
  }
  private hashKind(c: Cls) { if (c.hk < 0) { c.hk = 0; for (const k of c.mro) if (k.d.has('__hash__')) { c.hk = k.d.get('__hash__') === null ? 2 : 1; break } else if (k.d.has('__eq__')) { c.hk = 2; break } } return c.hk }
  private slot(v: Val, m: Map<any, any>): string {
    const h = '\x01' + this.hash(v) + ':', n: number = (m as any).mx ?? 0; let free = -1, asked = 0;
    for (let i = 0; i < n; i++) { const e = m.get(h + i); if (e === undefined) { if (free < 0) free = i; continue } if (asked++) this.charge(1); const q = Array.isArray(e) ? e[0] : e; if (q === v || this.eq(q, v)) return h + i }
    if (free < 0) { free = n; (m as any).mx = n + 1 } return h + free;
  }
  hash(v: Val): number {
    if (typeof v === 'number') return v; if (typeof v === 'boolean') return +v; if (v === null) return 271; if (typeof v === 'string') return strHash(v); if (v instanceof Flt) return Number.isSafeInteger(v.f) ? v.f : strHash('f' + v.f);
    if (v instanceof Inst && this.hashKind(v.c) === 1) return needInt(this.call(v.c.get('__hash__'), [v]), '__hash__ to return a whole number'); if (v instanceof Tuple) return strHash('(' + v.a.map(x => this.hash(x)).join(',')); if (v instanceof PSet && v.fz) return strHash('{' + [...v.m.values()].map(x => this.hash(x)).sort().join(','));
    const k = this.plain(v); return typeof k === 'string' ? strHash(k) : this.oid(k);
  }
  dget(d: Dict, k: Val): Val { return d.m.get(this.key(k, d.m))?.[1] }
  dset(d: Dict, k: Val, v: Val) { const kk = this.key(k, d.m), e = d.m.get(kk); if (e) e[1] = v; else d.m.set(kk, [k, v]) }
  sadd(s: PSet, x: Val) { const k = this.key(x, s.m); if (!s.m.has(k)) s.m.set(k, x) }
  mkset(it: Iterable<Val>) { const s = new PSet(); for (const x of it) this.sadd(s, x); return s }
  /** Is this entry of one set or dict also in the map of another? */
  private shares(m: Map<any, any>, k: any, x: Val) { return m.has(isSlot(k) ? this.key(x, m) : k) }
  bin(op: string, x: Val, y: Val): Val {
    if (isNum(x) && isNum(y)) {
      const a = num(x), b = num(y), fl = x instanceof Flt || y instanceof Flt;
      if ((op === '/' || op === '//' || op === '%') && b === 0) raise('ZeroDivisionError', op === '%' ? 'modulo by zero' : 'division by zero');
      switch (op) {
        case '+': return fl ? new Flt(a + b) : int(a + b); case '-': return fl ? new Flt(a - b) : int(a - b); case '*': return fl ? new Flt(a * b) : int(a * b);
        case '/': return new Flt(a / b); case '//': return fl ? new Flt(Math.floor(a / b)) : int((a - (((a % b) + b) % b)) / b); case '%': { const r = a % b, m = r !== 0 && (r < 0) !== (b < 0) ? r + b : r; return fl ? new Flt(m) : int(m) }
        case '**': { if (!fl && b >= 0) { const r = a ** b; return Number.isSafeInteger(r) ? int(r) : int(NaN) } if (a === 0 && b < 0) raise('ZeroDivisionError', 'zero cannot be raised to a negative power'); const r = a ** b; if (!Number.isFinite(r) && Number.isFinite(a) && Number.isFinite(b)) raise(a < 0 && b % 1 ? 'ValueError' : 'OverflowError', a < 0 && b % 1 ? 'a negative number to a broken power is not supported here' : 'result too large'); return new Flt(r) }
      }
      if (fl) raise('TypeError', `unsupported operand types for ${op}: 'float'`);
      if ((op === '<<' || op === '>>') && b < 0) raise('ValueError', 'negative shift count');
      if (typeof x === 'boolean' && typeof y === 'boolean' && '&|^'.includes(op)) return op === '&' ? x && y : op === '|' ? x || y : x !== y;
      const A = BigInt(a), B = BigInt(op === '<<' && b > 60 && a ? 60 : b);
      return big(op === '&' ? A & B : op === '|' ? A | B : op === '^' ? A ^ B : op === '<<' ? A << B : A >> B);
    }
    if (x instanceof Inst || y instanceof Inst) { const [n, rn] = DUNDER[op], r = this.dunder(n, x, y); if (r !== undefined) return r; const q = this.dunder(rn, y, x); if (q !== undefined) return q }
    if (op === '+') {
      if (typeof x === 'string' && typeof y === 'string') { const t = x + y; if (t.length > WORD) this.charge(t.length >> 6); return this.cap(t) }
      if (x instanceof List && y instanceof List) { this.charge(x.a.length + y.a.length); if (x.a.length + y.a.length > BIGLIST) raise('MemoryError', 'that list is too big'); return new List(x.a.concat(y.a)) }
      if (x instanceof Tuple && y instanceof Tuple) { const t = new Tuple(x.a.concat(y.a)); if (isWide(t)) this.charge(t.a.length); if (t.a.length > BIGLIST) raise('MemoryError', 'that tuple is too big'); return t }
    }
    if (op === '*') {
      if (typeof x === 'number' && !isNum(y)) [x, y] = [y, x];
      if (typeof y === 'number' || typeof y === 'boolean') { const n = Math.max(0, +y); if (typeof x === 'string') { if (x.length * n > HOSTILE) this.cap('x'.repeat(HOSTILE + 1)); if (x.length * n > WORD) this.charge((x.length * n) >> 6); return x.repeat(n) } if (x instanceof List || x instanceof Tuple) { if (x.a.length * n > BIGLIST) raise('MemoryError', 'that list is too big'); const r: Val[] = []; for (let i = 0; i < n; i++) for (const q of x.a) r.push(q); if (x instanceof List || r.length > RECORD) this.charge(Math.ceil(r.length / 32)); return x instanceof List ? new List(r) : new Tuple(r) } }
    }
    if (x instanceof PSet && y instanceof PSet && '|&-^'.includes(op)) {
      const r = new PSet(); r.fz = x.fz; this.charge(op === '&' ? Math.min(x.m.size, y.m.size) : x.m.size + (op === '-' ? 0 : y.m.size)); const put = (k: any, q: Val) => { if (isSlot(k)) this.sadd(r, q); else if (!r.m.has(k)) r.m.set(k, q) };
      for (const [k, q] of x.m) if (op === '|' || this.shares(y.m, k, q) === (op === '&')) put(k, q); if (op === '|' || op === '^') for (const [k, q] of y.m) if (op === '|' || !this.shares(x.m, k, q)) put(k, q); return r;
    }
    if (op === '|' && x instanceof Dict && y instanceof Dict) { const d = M.dict.copy(this, x, [], NOKW); M.dict.update(this, d, [y], NOKW); return d }
    if (op === '|') { const ty = (v: Val) => v === null || v instanceof Cls || v instanceof Hint || v instanceof Tuple || (v instanceof Native && v.ty); if (ty(x) && ty(y) && x !== y && !(x === null && y === null)) return new Tuple([x, y].flatMap(v => v instanceof Tuple ? v.a : [v === null ? typeOf(null) : v])) } // int | None as a type
    if (op === '%' && typeof x === 'string') raise('TypeError', 'old "%" text formatting is not supported here; use an f-string');
    if (op === '+' && (typeof x === 'string' || typeof y === 'string')) raise('TypeError', `can only join str with str, not '${typeName(typeof x === 'string' ? y : x)}'. Use str(...) or an f-string`);
    return raise('TypeError', `unsupported operand types for ${op}: '${typeName(x)}' and '${typeName(y)}'`);
  }
  /** Comparing is free, except that long lists, tuples, sets and dicts cost a tick for each item looked at. */
  eq(x: Val, y: Val): boolean {
    if (x === y) return !(x instanceof Flt) || x.f === x.f; if (isNum(x) && isNum(y)) return num(x) === num(y);
    if (isSeq(x, y)) { const n = x.a.length; if (n !== y.a.length) return false; let i = 0; while (i < n && this.eq(x.a[i], y.a[i])) i++; if (n > RECORD) this.charge(Math.min(i + 1, n)); return i === n }
    if (x instanceof Dict && y instanceof Dict) { if (x.m.size !== y.m.size) return false; if (x.m.size > RECORD) this.charge(x.m.size); for (const [k, e] of x.m) { const o = y.m.get(isSlot(k) ? this.key(e[0], y.m) : k); if (!o || !this.eq(e[1], o[1])) return false } return true }
    if (x instanceof PSet && y instanceof PSet) return x.m.size === y.m.size && this.within(x, y);
    if (x instanceof Range && y instanceof Range) return x.n === y.n && (!x.n || (x.s === y.s && (x.n === 1 || x.st === y.st)));
    if (x instanceof Bound && y instanceof Bound) return x.self === y.self && x.f === y.f;
    let r = this.dunder('__eq__', x, y); if (r === undefined) r = this.dunder('__eq__', y, x); return r === undefined ? false : this.truth(r);
  }
  within(x: PSet, y: PSet): boolean { if (x.m.size > y.m.size) return false; if (x.m.size > RECORD) this.charge(x.m.size); for (const [k, q] of x.m) if (!this.shares(y.m, k, q)) return false; return true }
  lt(x: Val, y: Val): boolean { return isNum(x) && isNum(y) ? num(x) < num(y) : typeof x === 'string' && typeof y === 'string' ? x < y : this.truth(this.order('<', x, y)) }
  private order(op: string, x: Val, y: Val): Val {
    let a: any, b: any; if (isNum(x) && isNum(y)) { a = num(x); b = num(y) } else if (typeof x === 'string' && typeof y === 'string') { a = x; b = y }
    else if (isSeq(x, y)) { const n = Math.min(x.a.length, y.a.length); let i = 0; while (i < n && this.eq(x.a[i], y.a[i])) i++; if (n > RECORD) this.charge(Math.min(i + 1, n)); if (i < n) return this.order(op, x.a[i], y.a[i]); a = x.a.length; b = y.a.length }
    else if (x instanceof PSet && y instanceof PSet) return op === '<' ? x.m.size < y.m.size && this.within(x, y) : op === '<=' ? this.within(x, y) : op === '>' ? y.m.size < x.m.size && this.within(y, x) : this.within(y, x);
    else { const [n, rn] = COMPARE[op]; let r = this.dunder(n, x, y); if (r === undefined) r = this.dunder(rn, y, x); return r !== undefined ? r : raise('TypeError', `'${op}' not supported between instances of '${typeName(x)}' and '${typeName(y)}'`) }
    return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
  }
  cmp(op: string, x: Val, y: Val): Val {
    switch (op) {
      case '==': return this.eq(x, y); case '!=': { const r = this.dunder('__ne__', x, y); return r !== undefined ? this.truth(r) : !this.eq(x, y) } case '<': case '>': case '<=': case '>=': return this.order(op, x, y);
      case 'is': return x === y; case 'is not': return x !== y; case 'in': return this.has(y, x); case 'not in': return !this.has(y, x);
    }
  }
  has(c: Val, x: Val): boolean {
    if (typeof c === 'string') { if (typeof x === 'string') { const i = c.indexOf(x); if (c.length > WORD) this.charge(i < 0 ? c.length : i + x.length); return i >= 0 } return raise('TypeError', "'in <string>' needs a string on the left") }
    if (c instanceof Dict || c instanceof PSet) { this.charge(this.width(x)); return c.m.has(this.key(x, c.m)) }
    if (c instanceof List || c instanceof Tuple || c instanceof Deque) { let i = 0; for (; i < c.a.length; i++) if (this.eq(c.a[i], x)) { this.charge(i + 1); return true } this.charge(i); return false }
    if (c instanceof Range) { const n = num(x); return isNum(x) && Number.isInteger(n) && c.n > 0 && (c.st > 0 ? n >= c.s && n < c.e : n <= c.s && n > c.e) && (n - c.s) % c.st === 0 }
    if (c instanceof View && c.k === 'keys') return this.has(c.d, x); if (c instanceof View && c.k === 'items') { this.charge(1); const e = x instanceof Tuple && x.a.length === 2 ? c.d.m.get(this.key(x.a[0], c.d.m)) : undefined; return !!e && this.eq(e[1], x.a[1]) }
    if (c instanceof Cls && c.members) return c.members.some(m => m === x || this.eq(m.d.get('value'), x));
    const r = this.dunder('__contains__', c, x); if (r !== undefined) return this.truth(r); { const it = this.iter(c); for (let q; (q = it.nx()) !== DONE;) if (this.eq(q, x)) return true; return false }
  }
  /** What a value found in class c means when read through object o (or through the class itself, o = null). */
  private bind(m: Val, o: Val, c: Cls): Val { return m instanceof Fn ? (o === null ? m : new Bound(o, m)) : m instanceof Native ? (o === null || !m.meth ? m : new Bound(o, m)) : m instanceof Prop ? (o === null ? m : this.call(m.get, [o])) : m instanceof Static ? m.f : m instanceof ClassM ? new Bound(c, m.f) : m }
  attr(o: Val, n: string): Val {
    if (o instanceof Inst) {
      const x = o.d.get(n); if (x !== undefined) return x; const m = o.c.get(n); if (m !== undefined) return this.bind(m, o, o.c);
      if (n === '__dict__') { const d = new Dict(); this.charge(o.d.size > RECORD ? o.d.size : 0); for (const [k, q] of o.d) this.dset(d, k, q); return d } const g = o.c.get('__getattr__'); if (g !== undefined) return this.call(g, [o, n]); if (n === '__cause__') return null;
      if (own(OBJM, n)) return new Bound(o, OBJM[n]);
    }
    else if (o instanceof Host) { if (Object.hasOwn(o.at, n)) return o.at[n]; raise('AttributeError', `${/^[aeiou]/i.test(o.kind) ? 'an' : 'a'} ${o.kind} has no '${n}'. It has: ${Object.keys(o.at).filter(k => k[0] !== '_').join(', ')}`) }
    else if (o instanceof Mod) { const x = o.g.get(n); if (x !== undefined) return x; if (o.any) return new Hint(n); raise('AttributeError', `the module ${o.name} has no '${n}' in this game`) }
    else if (o instanceof Cls) { const m = o.get(n); if (m !== undefined) return this.bind(m, null, o); if (n === '__name__' || n === '__qualname__') return o.name; if (n === '__doc__') return o.doc; if (n === '__mro__') return new Tuple([...o.mro, OBJECT]); if (n === '__members__' && o.members) { const d = new Dict(); for (const [k, x] of o.d) if (x instanceof Inst && x.c === o) this.dset(d, k, x); return d } if (own(OBJM, n)) return OBJM[n] }
    else if (o instanceof Super) { const c: Cls = o.o instanceof Cls ? o.o : o.o.c, me = o.o instanceof Cls ? null : o.o; for (let i = c.mro.indexOf(o.c) + 1; i < c.mro.length; i++) { const x = c.mro[i].d.get(n); if (x !== undefined) return n === '__new__' ? (x instanceof Static ? x.f : x) : this.bind(x, me, c) } if (own(OBJM, n)) return n === '__new__' || me === null ? OBJM[n] : new Bound(me, OBJM[n]) }
    else if (o instanceof Prop) { if (n === 'setter') return new Native('setter', (_v, [f]) => new Prop(o.get, f)); if (n === 'getter') return new Native('getter', (_v, [f]) => new Prop(f, o.set)); if (n === 'fget') return o.get }
    else {
      if (o instanceof Row) { const i = o.c.row!.indexOf(n); if (i >= 0) return o.a[i] } // a field may be called count or index, like the methods of a tuple
      const t = tableOf(o); if (t && Object.hasOwn(t, n)) { const x = new Native(n, (vm, a, k) => vm.meth(t[n], o, n, a, k)); x.pure = true; return x }
      if (o instanceof Row) { if (n === '_fields') return new Tuple(o.c.row!); const m = o.c.get(n); if (m !== undefined) return this.bind(m, o, o.c); if (n === '_replace') return N1('_replace', (_vm, _a, k) => { const a = o.a.slice(); for (const q in k) { const j = o.c.row!.indexOf(q); if (j < 0) raise('ValueError', `there is no field called '${q}'`); a[j] = k[q] } return new Row(a, o.c) }); if (n === '_asdict') return N1('_asdict', () => { const d = new Dict(); o.c.row!.forEach((k, j) => this.dset(d, k, o.a[j])); return d }) }
      if (o instanceof Fn || o instanceof Native) { const x = o.d?.get(n); if (x !== undefined) return x; if (n === '__name__' || n === '__qualname__') return o instanceof Fn ? o.p.name : o.name; if (n === '__doc__') return o instanceof Fn ? o.p.doc : null; if (o instanceof Fn && n === '__defaults__') return o.defs.length ? new Tuple(o.defs.slice(0, o.p.nd)) : null; if (o instanceof Native && o.ty && own(M, o.name) && own(M[o.name], n)) return N1(n, (vm, [s, ...a], k) => typeName(s) === o.name ? vm.meth(M[o.name][n], s, n, a, k) : raise('TypeError', `${o.name}.${n}() needs a ${o.name}, not ${typeName(s)}`)); if (o === BUILTINS.dict && n === 'fromkeys') return N1(n, (vm, [ks, x = null]) => { const d = new Dict(); for (const k of vm.list(ks)) vm.dset(d, k, x); return d }) }
      if (o instanceof Bound) { if (n === '__self__') return o.self; if (n === '__func__') return o.f; return this.attr(o.f, n) } if (o instanceof Deque && n === 'maxlen') return o.max; if (o instanceof Hint && n === '__name__') return o.name;
    }
    if (n === '__class__') return typeOf(o);
    return raise('AttributeError', `'${o instanceof Cls ? o.name : typeName(o)}' object has no attribute '${n}'`);
  }
  setattr(o: Val, n: string, x: Val) {
    if (o instanceof Inst) {
      const c = o.c; if (c.guard) { const m = c.get(n); if (m instanceof Prop) { if (m.set === null) raise('AttributeError', `property '${n}' of '${c.name}' object has no setter`); this.call(m.set, [o, x]); return } const s = c.get('__setattr__'); if (s !== undefined) { this.call(s, [o, n, x]); return } if (c.frozen) raise('FrozenInstanceError', `cannot assign to field '${n}'`); if (c.members && (n === 'name' || n === 'value')) raise('AttributeError', `cannot change the ${n} of an enum member`) }
      o.d.set(n, x); return;
    }
    if (o instanceof Cls) { if (o.sys) raise('TypeError', `cannot change the built-in class ${o.name}`); if (o.members?.includes(o.d.get(n))) raise('AttributeError', `cannot reassign member '${n}'`); o.d.set(n, x); o.hk = -1; if (x instanceof Prop || n === '__setattr__') o.guard = true; return }
    if (o instanceof Fn) { (o.d ??= new Map()).set(n, x); return }
    raise('AttributeError', o instanceof Host ? `you can read ${/^[aeiou]/i.test(o.kind) ? 'an' : 'a'} ${o.kind}, but not change it` : o instanceof Row ? `a ${o.c.name} cannot be changed. Make a new one with _replace(${n}=...)` : `'${typeName(o)}' object has no attribute '${n}'`);
  }
  private slice(s: Slice, n: number): [number, number, number] { const st = s.st === null ? 1 : needInt(s.st); if (!st) raise('ValueError', 'slice step cannot be zero'); const f = (v: Val, d: number) => { if (v === null) return d; let i = needInt(v); if (i < 0) i += n; return st > 0 ? Math.min(Math.max(i, 0), n) : Math.min(Math.max(i, -1), n - 1) }; return [f(s.lo, st > 0 ? 0 : n - 1), f(s.hi, st > 0 ? n : -1), st] }
  private at(i: Val, n: number, t: string): number { let k = needInt(i, `a whole number as the ${t} position`); if (k < 0) k += n; if (k < 0 || k >= n) raise('IndexError', `${t} index out of range`); return k }
  index(o: Val, i: Val): Val {
    if (o instanceof List && typeof i === 'number') { this.charge(1); const k = i < 0 ? i + o.a.length : i; if (k < 0 || k >= o.a.length) raise('IndexError', 'list index out of range'); return o.a[k] }
    if (o instanceof Dict) { this.charge(this.width(i)); const e = o.m.get(this.key(i, o.m)); if (e) return e[1]; if (o.counter) return 0; if (o.def != null) { const v = this.call(o.def, []); this.dset(o, i, v); return v } return raise('KeyError', i) }
    if (o instanceof List || o instanceof Tuple || typeof o === 'string' || o instanceof Range) {
      const n = o instanceof Range ? o.n : typeof o === 'string' ? o.length : o.a.length;
      if (i instanceof Slice) { const [lo, hi, st] = this.slice(i, n); if (o instanceof Range) return new Range(o.s + lo * o.st, o.s + hi * o.st, o.st * st); const src: any = typeof o === 'string' ? o : o.a, r: Val[] = []; if (st === 1 && typeof o === 'string') { const t = o.slice(lo, Math.max(lo, hi)); if (n > WORD) this.charge(t.length); return t } for (let k = lo; st > 0 ? k < hi : k > hi; k += st) r.push(src[k]); if (o instanceof List || n > (typeof o === 'string' ? WORD : RECORD)) this.charge(r.length); return typeof o === 'string' ? r.join('') : o instanceof List ? new List(r) : new Tuple(r) }
      const k = this.at(i, n, typeName(o)); if (o instanceof List || (!(o instanceof Range) && n > (typeof o === 'string' ? WORD : RECORD))) this.charge(1); return o instanceof Range ? o.s + k * o.st : typeof o === 'string' ? o[k] : o.a[k];
    }
    if (o instanceof Deque) { const k = this.at(i, o.a.length, 'deque'); this.charge(1 + Math.floor(Math.min(k, o.a.length - 1 - k) / 32)); return o.a[k] }
    const r = this.dunder('__getitem__', o, i); if (r !== undefined) return r; if (o instanceof Cls && o.members) { const m = typeof i === 'string' ? o.d.get(i) : undefined; return o.members.includes(m) ? m : raise('KeyError', i) } if (o instanceof Hint || o instanceof Cls || (o instanceof Native && o.ty)) return o; return raise('TypeError', `'${typeName(o)}' object cannot be indexed with [ ]`);
  }
  setIndex(o: Val, i: Val, x: Val) {
    if (o instanceof List && i instanceof Slice) { const [lo, hi, st] = this.slice(i, o.a.length); if (st !== 1) raise('ValueError', 'assigning with a step is not supported here'); const n = this.list(x); this.charge(n.length + 1 + (n.length === hi - lo ? 0 : Math.ceil((o.a.length - Math.max(lo, hi)) / 32))); o.a = [...o.a.slice(0, lo), ...n, ...o.a.slice(Math.max(lo, hi))]; return }
    if (o instanceof List || o instanceof Deque) { const k = this.at(i, o.a.length, 'list assignment'); this.charge(1); o.a[k] = x; return }
    if (o instanceof Dict) { this.charge(this.width(i)); this.dset(o, i, x); return }
    if (o instanceof Inst) { const m = o.c.get('__setitem__'); if (m !== undefined) { this.call(m, [o, i, x]); return } }
    raise('TypeError', `'${typeName(o)}' object does not support item assignment`);
  }
  iter(v: Val): Iter {
    if (v instanceof Iter) return v; let i = 0;
    if (v instanceof List || v instanceof Deque) return new Iter(() => { if (i >= v.a.length) return DONE; this.charge(1); return v.a[i++] });
    if (v instanceof Range) return new Iter(() => i < v.n ? v.s + v.st * i++ : DONE);
    if (v instanceof Tuple) return isWide(v) ? new Iter(() => { if (i >= v.a.length) return DONE; this.charge(1); return v.a[i++] }) : new Iter(() => i < v.a.length ? v.a[i++] : DONE);
    if (typeof v === 'string') return v.length > WORD ? new Iter(() => { if (i >= v.length) return DONE; this.charge(1); return v[i++] }) : new Iter(() => i < v.length ? v[i++] : DONE);
    if (v instanceof Gen) return new Iter(() => this.resume(v), v);
    if (v instanceof Dict || v instanceof PSet || v instanceof View) { const m: Map<any, any> = v instanceof View ? v.d.m : v.m, n = m.size, it = m.values(), kind = v instanceof View ? v.k : v instanceof Dict ? 'keys' : 'set'; return new Iter(() => { if (m.size !== n) raise('RuntimeError', `${kind === 'set' ? 'set' : 'dictionary'} changed size during iteration`); const r = it.next(); if (r.done) return DONE; this.charge(1); const e = r.value; return kind === 'set' ? e : kind === 'keys' ? e[0] : kind === 'values' ? e[1] : new Tuple([e[0], e[1]]) }) }
    if (v instanceof Inst) { const m = v.c.get('__iter__'); if (m !== undefined) { const it = this.call(m, [v]); return it instanceof Inst ? this.nexts(it) : it instanceof Iter || it instanceof Gen ? this.iter(it) : raise('TypeError', `__iter__ must return an iterator, not ${typeName(it)}. Use iter(...) or yield`) } }
    if (v instanceof Cls && v.members) { const m = v.members; return new Iter(() => i < m.length ? m[i++] : DONE) }
    return raise('TypeError', `'${typeName(v)}' object is not iterable`);
  }
  /** An object with __next__ as an iterator. */
  nexts(it: Inst): Iter { const nx = it.c.get('__next__'); if (nx === undefined) raise('TypeError', `'${it.c.name}' object is not an iterator: it has no __next__`); return new Iter(() => { try { return this.call(nx, [it]) } catch (e) { if (e instanceof PyErr && e.v.c.mro.includes(EXC.StopIteration)) return DONE; throw e } }) }
  /** All items at once, at the same cost as walking them. */
  list(v: Val): Val[] { if (v instanceof List || v instanceof Tuple || v instanceof Deque) { if (!(v instanceof Tuple) || isWide(v)) this.charge(v.a.length); return v.a.slice() } const it = this.iter(v), r: Val[] = []; for (let x; (x = it.nx()) !== DONE;) { r.push(x); if (r.length > BIGLIST) raise('MemoryError', 'that list is too big') } return r }
  sort(a: Val[], kw: Kw): Val[] {
    const f = kw.key ?? null, rev = kw.reverse !== undefined && this.truth(kw.reverse), n = a.length; this.charge(n * Math.ceil(Math.log2(Math.max(2, n))));
    const d = a.map(v => [f === null ? v : this.call(f, [v]), v]); d.sort((x, y) => this.lt(x[0], y[0]) ? (rev ? 1 : -1) : this.lt(y[0], x[0]) ? (rev ? -1 : 1) : 0); return d.map(x => x[1]);
  }
  /** str() or repr() for the program itself: writing out a long list costs a tick an item. print() is free. */
  text(v: Val, r = false): string { const old = this.seen; this.seen = 0; const s = r ? this.repr(v) : this.str(v), n = this.seen; this.seen = old; if (n > RECORD) this.charge(n); return this.cap(s) }
  private said(s: Val, n: string): string { return typeof s === 'string' ? s : raise('TypeError', `${n} must return text, not ${typeName(s)}`) }
  str(v: Val): string { if (typeof v === 'string') return v; if (v instanceof Inst) { const m = v.c.get('__str__'); if (m !== undefined) return this.said(this.call(m, [v]), '__str__'); if (v.c.members) return `${v.c.name}.${v.d.get('name')}`; if (v.c.exc) { const a = v.d.get('args').a; return a.length === 0 ? '' : a.length === 1 ? (v.c.name === 'KeyError' ? this.repr(a[0]) : this.str(a[0])) : this.repr(new Tuple(a)) } } return this.repr(v) }
  repr(v: Val, d = 0): string {
    if (d > 20) return '...'; const r = (x: Val) => this.repr(x, d + 1); if (v instanceof Row) { this.seen += v.a.length; return `${v.c.name}(${v.a.map((x, i) => v.c.row![i] + '=' + r(x)).join(', ')})` }
    if (v === null) return 'None'; if (typeof v === 'boolean') return v ? 'True' : 'False'; if (typeof v === 'number') return String(v); if (v instanceof Flt) return fstr(v.f);
    if (typeof v === 'string') { const q = v.includes("'") && !v.includes('"') ? '"' : "'"; return q + v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r').replaceAll(q, '\\' + q) + q }
    if (v instanceof List || v instanceof Tuple || v instanceof Deque) this.seen += v.a.length; else if (v instanceof Dict || v instanceof PSet) this.seen += v.m.size;
    if (v instanceof List) return '[' + v.a.map(r).join(', ') + ']'; if (v instanceof Tuple) return '(' + v.a.map(r).join(', ') + (v.a.length === 1 ? ',)' : ')');
    if (v instanceof Dict) { const b = '{' + [...v.m.values()].map(e => r(e[0]) + ': ' + r(e[1])).join(', ') + '}'; return v.counter ? `Counter(${v.m.size ? b : ''})` : v.def !== undefined ? `defaultdict(${v.def === null ? 'None' : `<class '${v.def.name ?? 'function'}'>`}, ${b})` : b }
    if (v instanceof PSet && v.fz) return `frozenset(${v.m.size ? '{' + [...v.m.values()].map(r).join(', ') + '}' : ''})`; if (v instanceof PSet) return v.m.size ? '{' + [...v.m.values()].map(r).join(', ') + '}' : 'set()'; if (v instanceof Deque) return 'deque([' + v.a.map(r).join(', ') + ']' + (v.max !== null ? `, maxlen=${v.max}` : '') + ')'; if (v instanceof Range) return `range(${v.s}, ${v.e}${v.st !== 1 ? ', ' + v.st : ''})`;
    if (v instanceof Inst) { const m = v.c.get('__repr__'); if (m !== undefined) return this.said(this.call(m, [v]), '__repr__'); if (v.c.members) return `<${v.c.name}.${v.d.get('name')}: ${r(v.d.get('value'))}>`; return this.plainRepr(v, r) }
    if (v instanceof Host) return `<${v.kind} ${Object.entries(v.at).filter(([k, x]) => k[0] !== '_' && !(x instanceof Native)).map(([k, x]) => k + '=' + r(x)).join(' ')}>`; if (v instanceof Cls || (v instanceof Native && v.ty)) return `<class '${v.name}'>`; if (v instanceof Only) return v.name; if (v instanceof Fn) return `<function ${v.p.name}>`; if (v instanceof View) return `dict_${v.k}([${this.list(v).map(r).join(', ')}])`; return `<${typeName(v)}>`;
  }
  plainRepr(v: Inst, r = (x: Val) => this.repr(x)) { return v.c.exc ? `${v.c.name}(${v.d.get('args').a.map(r).join(', ')})` : `<${v.c.name} object>` }
  format(v: Val, spec: string): string {
    if (v instanceof Inst && v.c.get('__format__') !== undefined) return this.said(this.call(v.c.get('__format__'), [v, spec]), '__format__'); if (!spec) return this.str(v); const m = /^(?:(.)?([<>^=]))?([+ ])?(0)?(\d+)?(,)?(?:\.(\d+))?([a-zA-Z%])?$/.exec(spec); if (!m) return raise('ValueError', `invalid format specifier '${spec}'`);
    let [, fill, al, sg, zero, w, comma, pr, ty] = m, s: string; const p = pr === undefined ? 6 : +pr;
    if (isNum(v) && typeof v !== 'boolean' || (typeof v === 'boolean' && ty)) {
      const n = num(v), a = Math.abs(n); if (ty === 'd' && v instanceof Flt) raise('ValueError', "format code 'd' needs a whole number, not a float");
      if (ty === 'f' || ty === '%') s = fixed(ty === '%' ? a * 100 : a, p) + (ty === '%' ? '%' : ''); else if (ty === 'e') s = a.toExponential(p).replace(/e([+-])(\d)$/, 'e$10$2'); else if (ty === 'x' || ty === 'b' || ty === 'o') s = a.toString(ty === 'x' ? 16 : ty === 'b' ? 2 : 8); else if (v instanceof Flt && pr !== undefined) s = String(+a.toPrecision(Math.max(1, p))); else s = v instanceof Flt ? fstr(a) : String(a);
      if (comma) s = s.replace(/^\d+/, x => x.replace(/\B(?=(\d{3})+$)/g, ',')); const sign = n < 0 || Object.is(n, -0) ? '-' : sg || ''; if (zero && !al) return sign + s.padStart(+(w || 0) - sign.length, '0'); s = sign + s; al ||= '>';
    } else { s = this.str(v); if (pr !== undefined) s = s.slice(0, +pr); al ||= '<' }
    const g = +(w || 0) - s.length; if (g <= 0) return s; fill ||= zero ? '0' : ' '; if (g > 10000) raise('MemoryError', 'too wide'); return al === '<' ? s + fill.repeat(g) : al === '^' ? fill.repeat(g >> 1) + s + fill.repeat(g - (g >> 1)) : fill.repeat(g) + s;
  }
  flush() { if (this.tail) { const t = this.tail; this.tail = ''; this.print(t) } }
  print(s: string, end = '\n') { s = this.tail + s; this.tail = ''; if (!end.endsWith('\n')) { this.tail = this.cap(s + end); return } s += end.slice(0, -1); if (this.outLines++ < 5000) this.out.push(s.length > 2000 ? s.slice(0, 2000) + '…' : s) }
}
const N1 = (n: string, fn: Native['fn']) => { const x = new Native(n, fn); x.pure = true; return x };
// toFixed rounds on the exact binary value like CPython does.
const fixed = (n: number, p: number) => n >= 1e21 ? String(BigInt(Math.round(n))) + (p ? '.' + '0'.repeat(p) : '') : p === 0 ? String(half(n)) : n.toFixed(p);
