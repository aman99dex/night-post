// One wave of one night. The player's program is the only thing that moves time forward, so the same code and seed always end the same way.
import { VM, Host, Halt, Native, PyErr, raise, typeName, type Val } from '../lang/vm.ts';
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
  | { kind: 'bars'; label: string; v: number[]; names?: string[]; max?: number; limit?: number; bad?: number[]; mark?: number[] } // one bar each: machines, shards, queue depths
  | { kind: 'grid'; label: string; w: number; v: number[] } // v holds 0 empty, 1 filled, 2 active, 3 bad, 4 done, 5 wall
  | { kind: 'graph'; label: string; nodes: { x: number; y: number; name?: string; s?: 0 | 1 | 2 | 3 | 4 }[]; edges: { a: number; b: number; s?: 0 | 1 | 2 | 3 | 4; w?: number }[] } // x and y from 0 to 1; s as in grid
  | { kind: 'line'; label: string; v: number[]; max?: number; limit?: number; v2?: number[] }; // a history, newest last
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

export class Run {
  night: Night; wave: number; vm!: VM; rnd: () => number; world: any = {}; ev: Ev[] = []; out: string[] = []; heat = new Map<number, number>();
  L: Letter[] = []; tray: Letter[] = []; nextL = 0; good = 0; late = 0; lost = 0; waited = 0; dawn = 0; strikes = 0; over = false; res: Result | null = null; code: string; lib: string; firstBad: { why: string; line: number; at: number } | null = null; total = 0; byHost = new Map<Host, Letter>();
  constructor(night: Night, wave: number, seed: number, code: string, lib = '') {
    this.night = night; this.wave = wave; this.rnd = rng(seed * 7919 + (night.seed ?? hash(night.id)) * 101 + wave); this.code = code; this.lib = lib;
    this.night.setup(this, wave); this.total ||= this.L.length; this.L.sort((a, b) => a.at - b.at); this.L.forEach(l => this.byHost.set(l.h, l)); this.boot(0);
  }
  private boot(now: number) {
    const vm = new VM(this.code, this.api(), { lib: this.lib }, this.night.driver); vm.now = now; vm.limit = this.dawn; vm.rnd = this.rnd; vm.heat = this.heat; vm.out = this.out;
    if (this.night.noHeap) vm.locked.heapq = 'heapq is still locked. Win the third night with your own version and it is yours'; this.vm = vm;
  }
  /** Remembers the first thing that went wrong, and the player's line that caused it. */
  blame(why: string) { this.firstBad ??= { why, line: this.vm.mainLine(), at: this.vm.now } }
  emit(k: string, x: Partial<Ev> = {}) { this.ev.push({ k, at: this.vm?.now ?? 0, ...x }) }
  letter(at: number, due: number, road: number, a: Record<string, Val>) { at = Math.round(at); due = Math.round(due); const l: Letter = { h: new Host('letter', { id: this.L.length + 1, ...a, due }), at, due, road, state: 'far' }; this.L.push(l); return l }
  sync() { while (this.nextL < this.L.length && this.L[this.nextL].at <= this.vm.now) { const l = this.L[this.nextL++]; l.state = 'tray'; this.tray.push(l); this.emit('arrive', { id: l.h.at.id }) } }
  spend(n: number) { this.vm.charge(n); this.sync() }
  get left() { return this.total - this.good - this.late - this.lost }
  held(h: Val, what = 'send'): Letter { const l = this.byHost.get(h); if (!l) raise('TypeError', `${what}() needs a letter, not ${typeName(h)}`); if (l!.state !== 'hand') raise('ValueError', l!.state === 'gone' ? 'that letter has already left the office' : 'that letter is not in your hands'); return l! }
  deliver(l: Letter, road: number) { l.state = 'gone'; if (road !== l.road) { this.lost++; this.blame(`letter ${l.h.at.id} went down road ${road} and was lost`); this.emit('lost', { road }) } else if (this.vm.now > l.due) { this.late++; this.blame(`letter ${l.h.at.id} was ${this.vm.now - l.due} ticks late`); this.emit('send', { road, late: true }) } else { this.good++; this.emit('send', { road, late: false }) } }
  strike() { this.strikes++; this.emit('strike'); throw new Halt('strike') }
  private api(): Record<string, Val> {
    const f: Record<string, (vm: VM, a: Val[]) => Val> = {
      is_open: () => this.left > 0, waiting: () => { this.spend(1); return this.tray.length },
      take: () => { this.spend(2); const l = this.tray.shift(); if (!l) return raise('RuntimeError', 'the tray is empty. Call wait() first'); l.state = 'hand'; return l.h },
      wait: vm => { this.spend(1); if (!this.tray.length && this.nextL < this.L.length) { const d = this.L[this.nextL].at - vm.now; this.waited += d; vm.sleep(d); this.sync() } return null },
      ...this.night.api(this),
    };
    const r: Record<string, Val> = {}; for (const n of Object.keys(f)) if (n[0] === '_' || this.night.calls.some(c => c[0].startsWith(n + '('))) r[n] = new Native(n, (vm, a) => f[n](vm, a)); return Object.assign(r, this.night.consts?.(this) ?? {});
  }
  /** Runs until game time `until`. Returns true once the wave is over. */
  step(until = Infinity, max = Infinity): boolean {
    if (this.over) return true;
    try { const r = this.vm.run(until, max); if (r === 'done') return this.finish(this.left > 0 ? 'ended' : 'done'); this.sync(); if (this.left <= 0) return this.finish('done'); return false }
    catch (e: any) {
      if (e instanceof Halt && e.why === 'strike') { for (const l of this.L) if (l.state === 'hand') l.state = 'tray'; this.tray = this.L.slice(0, this.nextL).filter(l => l.state === 'tray'); const now = this.vm.now, bad = this.strikes > 500; this.night.reboot?.(this); this.boot(now); return bad ? this.finish('dawn') : false }
      if (e instanceof Halt) return this.finish(e.why);
      if (e instanceof PyErr) return this.finish(`${e.v.c.name}: ${this.vm.str(e.v)}`, e.line, e.file);
      if (e instanceof SyntaxErr) return this.finish('SyntaxError in lib: ' + e.message, e.line, 'lib');
      throw e;
    }
  }
  private finish(why: string, line = 0, file = 'main'): true { this.over = true; const need = Math.ceil(this.total * this.night.need[this.wave]); const x = this.night.judge?.(this) ?? ''; this.res = { ok: this.good >= need && !x && why === 'done', total: this.total, good: this.good, late: this.late, lost: this.lost, need, busy: this.night.score?.(this) ?? this.vm.now - this.waited, now: this.vm.now, why, line, file, extra: x, first: this.firstBad }; return true }
}
export function play(night: Night, wave: number, seed: number, code: string, lib = ''): Result { const r = new Run(night, wave, seed, code, lib); while (!r.step(Infinity, 1e7)); return r.res! }
/** The seeds a finished night is checked against, so a solution cannot be fitted to one night's post. */
export const HIDDEN = [11, 12, 13, 14];
