// One wave of one night. The player's program is the only thing that moves time forward, so the same code and seed always end the same way.
import { VM, Host, Halt, Native, NOKW, PyErr, raise, typeName, type Kw, type Val } from '../lang/vm.ts';
import { SyntaxErr } from '../lang/parse.ts';

export const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h + 100 };
/** Things the 3D valley can show. send, lost, pay {road}. arrive. sign {road}: the lamp walks there. fetch, back: a book crosses the river. knock, crash: the ridge office. strike: lightning.
 *  link {road, n}: a letter flies from village road to village n. dark {road}, light {road}: a village goes out or comes back. flood {road}: it turns blue. heat {n}: the furnace glows, 0 to 1. */
export type Ev = { k: string; at: number; road?: number; late?: boolean; n?: number; id?: number };
export type Letter = { h: Host; at: number; due: number; road: number; state: 'far' | 'tray' | 'hand' | 'gone' };
export type Result = { ok: boolean; total: number; good: number; late: number; lost: number; need: number; busy: number; now: number; why: string; line: number; file: string; extra: string; first: { why: string; line: number; at: number } | null };

/** What the player sees on the board above the valley. Rebuilt every frame, so return small plain data (at most about 60 items a panel, 3 panels). */
export type Panel =
  | { kind: 'cells'; label: string; v: (number | string | null)[]; mark?: number[]; bad?: number[]; dim?: number[] } // a row of boxes: an array, a queue, a cache, memory blocks
  | { kind: 'bars'; label: string; v: number[]; names?: string[]; max?: number; limit?: number; least?: true; bad?: number[]; mark?: number[] } // one bar each: machines, shards, queue depths
  | { kind: 'grid'; label: string; w: number; v: number[] } // v holds 0 empty, 1 filled, 2 active, 3 bad, 4 done, 5 wall
  | { kind: 'graph'; label: string; nodes: { x: number; y: number; name?: string; s?: 0 | 1 | 2 | 3 | 4 }[]; edges: { a: number; b: number; s?: 0 | 1 | 2 | 3 | 4; w?: number }[]; arrows?: true } // arrows: every link goes from a to b only; x and y from 0 to 1; s as in grid
  | { kind: 'line'; label: string; v: number[]; max?: number; limit?: number; least?: true; v2?: number[] }; // a history, newest last. least: the value must stay above the limit, not under it
export type Night = {
  /** Stable name: used for saves, seeds and the solution file. Never change it once shipped. */
  id: string; seed?: number; noHeap?: boolean;
  title: string; job: string; brief: string[]; calls: [string, string, string][]; start: string; need: number[]; sizes: string[]; par: number; hints: string[]; boss?: boolean;
  /** Code that runs after the player's file. For nights where the player only defines functions. */
  driver?: string;
  /** Words for the counters: [good, bad, waiting]. Default: On time, Late or lost, In the tray. */
  words?: [string, string, string];
  /** Which part of the valley the camera shows, and how bad the weather is (0 to 1). */
  place?: 'office' | 'ridge' | 'river' | 'floor' | 'network' | 'yard' | 'furnace'; storm?: number;
  card: { name: string; plain: string; work: string; practise: string; say: string; twist: string }; found: string[];
  setup(r: Run, wave: number): void; api(r: Run): Record<string, (vm: VM, a: Val[]) => Val>; consts?(r: Run): Record<string, Val>;
  view?(r: Run): Panel[]; bad?(r: Run): number; judge?(r: Run): string; score?(r: Run): number; unit?: string; reboot?(r: Run): void;
};

/** 'letter' -> 'a letter', 'order' -> 'an order' */
export const an = (kind: string) => (/^[aeiou]/i.test(kind) ? 'an ' : 'a ') + kind;
type Arg = { n: string; opt: boolean };
/** The argument names in a call as the player reads it: 'make(step, key)'. `key=1` and `[key]` are optional. null means anything goes ('*items', '...'). */
export const argsOf = (sig: string): Arg[] | null => {
  const r: Arg[] = []; let round = 0, square = 0, cur: Arg | null = null;
  for (const m of sig.slice(sig.indexOf('(') + 1).matchAll(/[A-Za-z_]\w*|\.\.\.|[^\s\w]|\d+/g)) {
    const c = m[0]; if (c === '*' || c === '...') return null; if (c === ')' && !round) break;
    if (c === '(' || c === '{') round++; else if (c === ')' || c === '}') round--; else if (c === '[') square++; else if (c === ']') square--; else if (c === ',') { if (!round) cur = null } else if (c === '=') { if (cur) cur.opt = true } else if (!cur && /[A-Za-z_]/.test(c)) r.push(cur = { n: c, opt: square > 0 });
  }
  return r;
};
/** Turns `f(a, key=b)` into plain arguments in the written order, or says clearly what is wrong. */
export const bind = (name: string, sig: Arg[] | null, a: Val[], kw: Kw): Val[] => {
  if (!sig) { for (const k in kw) raise('TypeError', `${name}() takes no named arguments. Give the values in order`); return a }
  const list = sig.map(s => s.n).join(', '); if (a.length > sig.length) raise('TypeError', `${name}() takes ${sig.length === 0 ? 'nothing in its brackets' : `${sig.length} value${sig.length === 1 ? '' : 's'} (${list})`}, but ${a.length} ${a.length === 1 ? 'was' : 'were'} given`);
  const r = a.slice(); for (const k in kw) { const i = sig.findIndex(s => s.n === k); if (i < 0) raise('TypeError', `${name}() has no argument called '${k}'. ${list ? 'It takes: ' + list : 'It takes nothing'}`); if (r[i] !== undefined) raise('TypeError', `${name}() got '${k}' twice`); r[i] = kw[k] }
  const miss = sig.find((s, i) => !s.opt && r[i] === undefined); if (miss) raise('TypeError', `${name}() is missing '${miss.n}'. Write it as ${name}(${list})`); return r;
};

export class Run {
  night: Night; wave: number; vm!: VM; rnd: () => number; world: any = {}; ev: Ev[] = []; out: string[] = []; heat = new Map<number, number>();
  L: Letter[] = []; tray: Letter[] = []; nextL = 0; good = 0; late = 0; lost = 0; waited = 0; dawn = 0; strikes = 0; over = false; res: Result | null = null; code: string; lib: string; firstBad: { why: string; line: number; at: number } | null = null; total = 0; byHost = new Map<Host, Letter>();
  constructor(night: Night, wave: number, seed: number, code: string, lib = '') {
    this.night = night; this.wave = wave; this.rnd = rng(seed * 7919 + (night.seed ?? hash(night.id)) * 101 + wave); this.code = code; this.lib = lib;
    this.night.setup(this, wave); this.total ||= this.L.length; this.L.sort((a, b) => a.at - b.at); this.L.forEach(l => this.byHost.set(l.h, l)); this.boot(0);
  }
  private boot(now: number) {
    const vm = new VM(this.code, this.api(), { lib: this.lib }, this.night.driver); vm.now = now; vm.limit = this.dawn; vm.rnd = this.rnd; vm.heat = this.heat; vm.out = this.out;
    // The world catches up before each of its functions and is checked after it, so letters arrive and the wave ends at the same tick at any speed.
    vm.before = () => this.sync(); vm.after = () => { if (this.total > 0 && this.left <= 0) throw new Halt('done') };
    if (this.night.noHeap) vm.locked.heapq = 'heapq is still locked. Win the third night with your own version and it is yours'; this.vm = vm;
  }
  /** Remembers the first thing that went wrong, and the player's line that caused it: the one at work now, or the last one that ran before driver code took over. */
  blame(why: string) { this.firstBad ??= { why, line: this.vm.blameLine(), at: this.vm.now } }
  emit(k: string, x: Partial<Ev> = {}) { this.ev.push({ k, at: this.vm?.now ?? 0, ...x }) }
  letter(at: number, due: number, road: number, a: Record<string, Val>, kind = 'letter') { at = Math.round(at); due = Math.round(due); const l: Letter = { h: new Host(kind, { id: this.L.length + 1, ...a, due }), at, due, road, state: 'far' }; this.L.push(l); return l }
  sync() { while (this.nextL < this.L.length && this.L[this.nextL].at <= this.vm.now) { const l = this.L[this.nextL++]; l.state = 'tray'; this.tray.push(l); this.emit('arrive', { id: l.h.at.id, at: l.at }) } }
  spend(n: number) { this.vm.charge(n); this.sync() }
  get left() { return this.total - this.good - this.late - this.lost }
  /** What tonight's items are called: letter, request, order... */
  get kind() { return this.L[0]?.h.kind ?? 'letter' }
  held(h: Val, what = 'send'): Letter { const l = this.byHost.get(h); if (!l) return raise('TypeError', h === undefined ? `${what}() needs ${an(this.kind)}, but nothing was given` : `${what}() needs ${an(this.kind)}, not ${typeName(h)}`); const k = l.h.kind; if (l.state !== 'hand') raise('ValueError', l.state === 'gone' ? `you are already done with that ${k}` : `that ${k} is not in your hands`); return l }
  deliver(l: Letter, road: number) { l.state = 'gone'; if (road !== l.road) { this.lost++; this.blame(`${l.h.kind} ${l.h.at.id} went down road ${road} and was lost`); this.emit('lost', { road }) } else if (this.vm.now > l.due) { this.late++; this.blame(`${l.h.kind} ${l.h.at.id} was ${this.vm.now - l.due} ticks late`); this.emit('send', { road, late: true }) } else { this.good++; this.emit('send', { road, late: false }) } }
  strike() { this.strikes++; this.emit('strike'); throw new Halt('strike') }
  private empty() { const k = this.kind, h = this.L.filter(l => l.state === 'hand').length; return this.nextL < this.L.length ? 'the tray is empty. Call wait() first' : h ? `the tray is empty and no more ${k}s will come tonight. You still hold ${h} ${k}${h === 1 ? '' : 's'}: finish ${h === 1 ? 'it' : 'them'} first` : `the tray is empty and no more ${k}s will come tonight` }
  private api(): Record<string, Val> {
    const f: Record<string, (vm: VM, a: Val[]) => Val> = {
      is_open: () => this.left > 0, waiting: () => { this.spend(1); return this.tray.length },
      take: () => { this.spend(2); const l = this.tray.shift(); if (!l) return raise('RuntimeError', this.empty()); l.state = 'hand'; return l.h },
      wait: vm => { this.spend(1); if (!this.tray.length && this.nextL < this.L.length) { const d = this.L[this.nextL].at - vm.now; this.waited += d; vm.sleep(d); this.sync() } return null },
      ...this.night.api(this),
    };
    const r: Record<string, Val> = {}; for (const n of Object.keys(f)) { const sigs = this.night.calls.filter(c => c[0].startsWith(n + '(')).map(c => argsOf(c[0])); if (n[0] !== '_' && !sigs.length) continue; const sig = sigs.includes(null) || !sigs.length ? null : sigs.reduce((a, b) => b!.length > a!.length ? b : a)!.map((s, i) => ({ ...s, opt: s.opt || sigs.some(o => o!.length <= i) })); r[n] = new Native(n, (vm, a, kw) => n[0] === '_' && vm.file !== 'driver' ? raise('NameError', `name '${n}' is not defined`) : f[n](vm, sig || kw !== NOKW ? bind(n, sig, a, kw) : a)) } return Object.assign(r, this.night.consts?.(this) ?? {});
  }
  /** Runs until game time `until`. Returns true once the wave is over. */
  step(until = Infinity, max = Infinity): boolean {
    if (this.over) return true;
    try { const r = this.vm.run(until, max); if (r === 'done') return this.finish(this.left > 0 ? 'ended' : 'done'); this.sync(); return false }
    catch (e: any) {
      if (e instanceof Halt && e.why === 'strike') { for (const l of this.L) if (l.state === 'hand') l.state = 'tray'; this.tray = this.L.slice(0, this.nextL).filter(l => l.state === 'tray'); const now = this.vm.now; this.night.reboot?.(this); if (this.total > 0 && this.left <= 0) return this.finish('done'); this.boot(now); return this.strikes > 500 ? this.finish('dawn') : false }
      if (e instanceof Halt) return this.finish(e.why);
      if (e instanceof PyErr) { let s: string; try { s = this.vm.str(e.v) } catch { s = '(its text could not be shown)' } return this.finish(`${e.v.c.name}: ${s}`, e.line, e.file) }
      if (e instanceof SyntaxErr) return this.finish('SyntaxError in lib: ' + e.message, e.line, 'lib');
      throw e;
    }
  }
  private finish(why: string, line = 0, file = 'main'): true { this.over = true; this.sync(); this.vm.flush(); const need = Math.ceil(this.total * this.night.need[this.wave]); const x = this.night.judge?.(this) ?? ''; this.res = { ok: this.good >= need && !x && why === 'done', total: this.total, good: this.good, late: this.late, lost: this.lost, need, busy: this.night.score?.(this) ?? this.vm.now - this.waited, now: this.vm.now, why, line, file, extra: x, first: this.firstBad }; return true }
}
export function play(night: Night, wave: number, seed: number, code: string, lib = ''): Result { const r = new Run(night, wave, seed, code, lib); while (!r.step(Infinity, 1e7)); return r.res! }
/** The seeds a finished night is checked against, so a solution cannot be fitted to one night's post. */
export const HIDDEN = [11, 12, 13, 14];
