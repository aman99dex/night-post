import './board.css';
import type { Panel } from '../sim/run.ts';

// ---------- layout: pure maths, tested in test/board.test.ts ----------
const LINE = 20, MORE = 16, GAP = 13, FOOT = 7, WIDE = .6; // label line, a second label line, space between panels, room for a marker under a cell, width of one Fira Code letter in em
export const real = (n: unknown): number => typeof n === 'number' && Number.isFinite(n) ? n : 0;
/** A number in at most 6 letters: 9999, 12.3k, -4.5M. */
export function fmt(x: number): string {
  const n = real(x), a = Math.abs(n); if (a < 1e4) return String(+n.toFixed(a < 10 ? 2 : a < 100 ? 1 : 0)); if (a >= 9.995e14) return n.toExponential(0).replace('+', '');
  let v = n, i = -1; while (Math.abs(v) >= 999.5) { v /= 1000; i++ } return +v.toFixed(Math.abs(v) < 99.95 ? 1 : 0) + 'kMBT'[i];
}
export const cut = (s: string, n: number) => s.length <= n ? s : n < 2 ? s.slice(0, Math.max(0, n)) : s.slice(0, n - 1).trimEnd() + '…';
/** Breaks a label into at most `most` lines. The first may be shorter, to leave room for a number. The last is cut if it is still too long. */
export function wrap(s: string, first: number, W: number, width: (s: string) => number, most = 2): string[] {
  const trim = (s: string, room: number) => { if (width(s) <= room) return s; let n = s.length; while (n > 1 && width(cut(s, n)) > room) n--; return cut(s, n) }, out: string[] = []; let w = s.split(' ');
  while (w.length) { const room = out.length ? W : first; if (out.length === most - 1 || width(w.join(' ')) <= room) { out.push(trim(w.join(' '), room)); break } let k = 1; while (k < w.length && width(w.slice(0, k + 1).join(' ')) <= room) k++; out.push(trim(w.slice(0, k).join(' '), room)); w = w.slice(k) } return out;
}
export type Cells = { tier: number; font: number; chars: number; cw: number; ch: number; gap: number; per: number; rows: number; foot: number; h: number };
// Each step is smaller than the last: [font size, longest name] and then plain squares with no text.
const TIERS: [number, number][] = [[13, 99], [11.5, 99], [10.5, 99], [10.5, 10], [10.5, 7], [10.5, 5], [0, 14], [0, 10], [0, 7], [0, 5], [0, 3]];
/** The largest way to write n boxes into W x H. num and str are the lengths of the longest number and the longest name. Names may be cut short, numbers never. */
export function fitCells(n: number, num: number, str: number, W: number, H: number, from = 0): Cells {
  let best!: Cells;
  for (let tier = from; tier < TIERS.length; tier++) {
    const [font, cap] = TIERS[tier], room = font ? Math.floor((W - 10) / (WIDE * font)) : 0; if (font && (num > room || (room < 4 && str > room))) continue;
    const chars = font ? Math.max(num, Math.min(str, cap, room)) : 0, ch = font ? font + 8 : cap, cw = font ? Math.min(W, Math.max(ch + 2, chars * WIDE * font + 10)) : cap, gap = font ? 3 : cap > 6 ? 2 : 1;
    const per = Math.max(1, Math.floor((W + gap) / (cw + gap))), rows = Math.max(1, Math.ceil(n / per)), foot = font || cap > 6 ? FOOT : 4;
    best = { tier, font, chars, cw, ch, gap, per, rows, foot, h: rows * (ch + foot) }; if (best.h <= H) break;
  }
  return best;
}
export type Bars = { rows: boolean; slot: number; bar: number };
/** A few named things read best as rows. Everything else stands up as columns. */
export function fitBars(n: number, named: boolean, W: number, H: number): Bars { if (named && n <= 8 && n * 14 <= H) { const slot = Math.min(20, H / Math.max(1, n)); return { rows: true, slot, bar: slot * .5 } } const slot = Math.min(52, W / Math.max(1, n)); return { rows: false, slot, bar: Math.min(26, slot > 5 ? slot - 2 : slot * .75) } }
export const fitGrid = (n: number, w: number, W: number, H: number) => { const cols = Math.max(1, Math.floor(real(w)) || 1), rows = Math.max(1, Math.ceil(n / cols)); return { cols, rows, s: Math.min(20, W / cols, H / rows) } };
/** Lowest and highest value to show. Always holds zero, the limit and every value, and is never empty. */
export function span(v: number[], max?: number, limit?: number): [number, number] { let lo = 0, hi = Math.max(0, real(max), real(limit) * 1.12); for (const x of v) { const n = real(x); if (n < lo) lo = n; if (n > hi) hi = n } return hi > lo ? [lo, hi] : [0, 1] }
const lens = (v: (number | string | null)[]) => { let num = 1, str = 0; for (const x of v) if (typeof x === 'number') num = Math.max(num, fmt(x).length); else if (x !== null && x !== undefined) str = Math.max(str, String(x).length); return [num, str] };
const LEAST = { cells: 21, bars: 26, grid: 26, graph: 36, line: 24 };
const ideal = (p: Panel, W: number) => p.kind === 'cells' ? fitCells(p.v.length, ...lens(p.v) as [number, number], W, Infinity).h : p.kind === 'bars' ? p.names && p.v.length <= 8 ? Math.max(28, p.v.length * 19) : 78 : p.kind === 'grid' ? fitGrid(p.v.length, p.w, W, Infinity).s * fitGrid(p.v.length, p.w, W, Infinity).rows : p.kind === 'graph' ? 190 : 58;
/** Gives each part what it wants if there is room. Otherwise each keeps its least and they share the rest by how much more they want. */
export function share(want: number[], least: number[], room: number): number[] {
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0), w = want.map((x, i) => Math.max(x, least[i])); if (sum(w) <= room) return w;
  const low = sum(least), more = sum(w) - low; return room <= low ? least.map(x => x * Math.max(0, room) / low) : w.map((x, i) => least[i] + (room - low) * (x - least[i]) / more);
}
export type Plan = { pad: number; W: number; y: number[]; h: number[]; total: number; two: number[] };
/** Where each panel goes in a W x H box. If the box is too short, the last panels are left out, so what is shown can be read. floor holds panels at a height they had a moment ago. two says how many more lines each label wants: they get them only if that pushes no panel out. */
export function plan(panels: Panel[], W: number, H: number, floor: number[] = [], two: number[] = []): Plan {
  const pad = W < 260 ? 10 : 16, top = pad - 3, inner = Math.max(0, W - 2 * pad); let k = Math.min(3, panels.length); const least = panels.map(p => LEAST[p.kind] ?? 24);
  const extra = (k: number) => MORE * two.slice(0, k).reduce((a, b) => a + b, 0), spare = (k: number) => H - 2 * top - k * LINE - extra(k) - (k - 1) * GAP, need = (k: number) => least.slice(0, k).reduce((a, b) => a + b, 0);
  if (two.some(Boolean) && spare(k) < need(k)) { const i = two.indexOf(Math.max(...two)); return plan(panels, W, H, floor, two.map((x, j) => j === i ? x - 1 : x)) } while (k && spare(k) < need(k)) k--;
  if (!k || inner < 40) return { pad, W: inner, y: [], h: [], total: 0, two: [] };
  const room = spare(k), ps = panels.slice(0, k), h = share(ps.map((p, i) => Math.min(Math.max(ideal(p, inner), floor[i] ?? 0), k > 1 ? room * .62 : room)), least.slice(0, k), room).map((x, i) => { const p = ps[i]; return p.kind === 'cells' ? Math.max(Math.min(x, fitCells(p.v.length, ...lens(p.v) as [number, number], inner, x).h), Math.min(x, floor[i] ?? 0), least[i]) : x }); // boxes that had to shrink give back what they do not use
  const y: number[] = []; let at = top; h.forEach((x, i) => { at += LINE + MORE * (two[i] ?? 0); y.push(at); at += x + GAP }); return { pad, W: inner, y, h, total: at - GAP + top, two };
}
/** What happened between two lists: [where, how many left, how many came in]. Lets a queue slide forward instead of blinking. */
export function match(a: unknown[], b: unknown[]): [number, number, number] {
  let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++; if (p === a.length || p === b.length) return [p, a.length - p, b.length - p];
  const same = (i: number, j: number) => { if (i >= a.length || j >= b.length) return false; for (; i < a.length && j < b.length; i++, j++) if (a[i] !== b[j]) return false; return true };
  for (let k = 1; k < 80; k++) { if (same(p + k, p)) return [p, k, 0]; if (same(p, p + k)) return [p, 0, k] } return [p, 0, 0];
}
export type Box = [x: number, y: number, x2: number, y2: number];
/** Does the line from a to b pass through the box? Used to keep names off the roads. */
export function crosses([x1, y1, x2, y2]: Box, ax: number, ay: number, bx: number, by: number): boolean { let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, x1, x2], [ay, by - ay, y1, y2]]) { if (!d) { if (p < lo || p > hi) return false; continue } const a = (lo - p) / d, b = (hi - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) } return t0 <= t1 }
export type Held = { v: number; at: number };
/** Rises at once, but falls only after the smaller value has been enough for a while. Stops the board from jumping about. */
export const hold = (old: Held | undefined, v: number, now: number, ms = 2500): Held => !old || v >= old.v || now - old.at > ms ? { v, at: now } : old;
/** The board in words, for people who cannot see it. */
export function describe(panels: Panel[]): string {
  const list = (v: unknown[]) => v.slice(0, 8).map(x => x === null || x === undefined ? 'empty' : typeof x === 'number' ? fmt(x) : String(x)).join(', ') + (v.length > 8 ? ` and ${v.length - 8} more` : ''), some = (a: number[] | undefined, w: string) => a?.length ? `, ${a.length} ${w}` : '';
  return panels.map(p => { const c = (s: number) => (p.kind === 'grid' ? p.v : p.kind === 'graph' ? p.nodes.map(n => n.s) : []).filter(x => x === s).length, states = () => [[2, 'active'], [3, 'bad'], [4, 'done']].map(([s, w]) => c(s as number) ? `, ${c(s as number)} ${w}` : '').join('');
    return p.label + ': ' + (p.kind === 'grid' ? `${p.v.length} squares${states()}` : p.kind === 'graph' ? `${p.nodes.length} points and ${p.edges.length} links${states()}` : !p.v.length ? 'empty' : p.kind === 'line' ? `now ${fmt(p.v[p.v.length - 1])}${p.limit === undefined ? '' : `, ${p.least ? 'at least' : 'limit'} ${fmt(p.limit)}`}` : (p.kind === 'bars' && p.names ? list(p.v.map((x, i) => `${p.names![i] ?? ''} ${fmt(x)}`.trim())) : list(p.v)) + (p.kind === 'bars' && p.limit !== undefined ? `, limit ${fmt(p.limit)}` : '') + some(p.mark, 'marked') + some(p.bad, 'bad')) }).join('. ');
}

// ---------- drawing ----------
const INK = { night: '#10243a', glass: '#10243ae0', slate: '#1b3a52', line: '#35566d', text: '#e3ece6', dim: '#a5bdc4', lamp: '#ffc46b', ember: '#ff8168', mark: '#8fd3ff', hole: '#0a1826' }, SAY = "'Commissioner Variable', sans-serif", CODE = "'Fira Code', monospace";
// One eased thing on the board: a cell, a bar, a point of a line or a node. x is NaN until it first gets a place.
type Item = { x: number; y: number; w: number; h: number; v: number; a: number; glow: number; on: boolean };
const item = (): Item => ({ x: NaN, y: 0, w: 0, h: 0, v: 0, a: 0, glow: 0, on: false });
type Slot = { p: Panel; it: Item[]; keys: unknown[]; y: number; h: number; lo: number; hi: number; tall?: Held; two?: Held; top?: Held; tier?: Held; few: boolean; mark: Set<number>; bad: Set<number>; dim: Set<number>; was: number[]; t: Float32Array };

/** Draws what a night's view() returns. */
export class Board {
  el: HTMLElement; cv = document.createElement('canvas'); c = this.cv.getContext('2d')!; W = 0; H = 0; dpr = 0;
  private sig = '[]'; private live: Panel[] = []; private slots: Slot[] = []; private lay: Plan = plan([], 0, 0); private fresh = false; private raf = 0; private last = 0; private f = 1; private moving = false; private alpha = 0; private tall = 0; private said = 0; private timer = 0; private still = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(el: HTMLElement) {
    this.el = el; el.textContent = ''; el.append(this.cv); this.cv.setAttribute('role', 'img');
    new ResizeObserver(([e]) => { this.W = e.contentRect.width; this.H = e.contentRect.height; this.fresh = true; if (this.W && this.H) this.wake(); else { cancelAnimationFrame(this.raf); this.raf = 0 } }).observe(el); addEventListener('resize', () => this.wake()); // the browser's zoom changes the pixel ratio but not this box
    Promise.all([document.fonts.load('13px ' + SAY), document.fonts.load('13px ' + CODE)]).then(() => this.wake(), () => { });
  }
  show(p: Panel[]) {
    const sig = JSON.stringify(p); if (sig === this.sig) return; this.sig = sig; this.live = p; this.fresh = true; this.wake();
    this.timer ||= window.setTimeout(() => { this.timer = 0; this.said = performance.now(); if (this.live.length) { this.cv.setAttribute('aria-label', describe(this.live)); this.el.removeAttribute('aria-hidden') } else this.el.setAttribute('aria-hidden', 'true') }, Math.max(0, this.said + 2000 - performance.now()));
  }
  private wake() { if (!this.raf && this.W && this.H && (this.live.length || this.alpha)) this.raf = requestAnimationFrame(t => this.frame(t)) }
  private frame(t: number) {
    this.raf = 0; const dt = Math.min(50, Math.max(4, t - this.last)); this.last = t; this.f = this.still.matches ? 1 : 1 - Math.exp(-dt / 80); this.moving = false;
    if (this.fresh) { this.fresh = false; if (this.live.length) this.settle(t) }
    const { c, W, H } = this, d = devicePixelRatio || 1, w = Math.round(W * d), h = Math.round(H * d); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    const on = this.live.length > 0 && this.lay.h.length > 0; this.alpha = this.ease(this.alpha, on ? 1 : 0, .01); if (!on && !this.alpha) { this.slots = []; this.tall = 0; return }
    if (on) this.tall = this.tall ? this.ease(this.tall, this.lay.total, .4) : this.lay.total; c.globalAlpha = this.alpha; c.fillStyle = INK.glass; c.beginPath(); c.roundRect(0, 0, W, this.tall, 8); c.fill(); c.save(); c.clip();
    for (const [i, s] of this.slots.entries()) { if (i >= this.lay.h.length) break; s.y = this.ease(s.y, this.lay.y[i], .3); c.save(); c.translate(this.lay.pad, s.y); this.head(s, this.lay.two[i] ?? 0); if (s.p.kind === 'cells') this.cells(s, s.p); else if (s.p.kind === 'bars') this.bars(s, s.p); else if (s.p.kind === 'grid') this.grid(s, s.p); else if (s.p.kind === 'graph') this.graph(s, s.p); else this.line(s, s.p); c.restore() }
    c.restore(); if (this.moving) this.wake();
  }
  private ease(now: number, to: number, near: number) { if (Math.abs(to - now) <= near) return to; const x = now + (to - now) * this.f; if (x !== to) this.moving = true; return x }
  /** New data or a new size: choose the layout and match old items to new ones. */
  private settle(now: number) {
    const ps = this.live.slice(0, 3); if (ps.length !== this.slots.length || ps.some((p, i) => p.kind !== this.slots[i].p.kind)) this.slots = ps.map(p => ({ p, it: [], keys: [], y: NaN, h: 0, lo: 0, hi: NaN, few: true, mark: new Set(), bad: new Set(), dim: new Set(), was: [], t: new Float32Array() }));
    const inner = plan(ps, this.W, 1e4).W; this.slots.forEach((s, i) => { s.p = ps[i]; s.two = hold(s.two, this.label(s.p, inner).lines.length - 1, now) }); const two = this.slots.map(s => s.two!.v), first = plan(ps, this.W, this.H, [], two); this.slots.forEach((s, i) => { s.tall = hold(s.tall, first.h[i] ?? 0, now) }); this.lay = plan(ps, this.W, this.H, this.slots.map(s => s.tall!.v), two);
    this.slots.forEach((s, i) => {
      const p = s.p = ps[i]; if (Number.isNaN(s.y)) s.y = this.lay.y[i] ?? NaN; s.h = this.lay.h[i] ?? 0;
      if (p.kind === 'grid') { if (s.was.length !== p.v.length) { s.was = p.v.slice(); s.keys = p.v; s.t = new Float32Array(p.v.length).fill(1) } let lit = 0; p.v.forEach((x, k) => { if (x !== s.keys[k]) { s.was[k] = s.keys[k] as number; s.t[k] = 0; if (x === 2) lit++ } }); s.few = lit <= 12; s.keys = p.v; return }
      const keys: unknown[] = p.kind === 'graph' ? p.nodes.map(n => n.name ?? '') : p.kind === 'bars' && p.names ? p.names : p.v, n = p.kind === 'graph' ? keys.length : p.v.length;
      if (p.kind !== 'graph' && (p.kind !== 'bars' || p.names)) { const [at, out, into] = match(s.keys, keys); if (out) s.it.splice(at, out); if (into) s.it.splice(at, 0, ...Array.from({ length: Math.min(into, 100) }, item)) } // bars without names are places, not things
      while (s.it.length < n) s.it.push(item()); s.it.length = n; s.keys = keys.slice();
      s.mark = new Set('mark' in p ? p.mark : []); s.bad = new Set('bad' in p ? p.bad : []); s.dim = new Set('dim' in p ? p.dim : []);
      s.it.forEach((o, k) => { const on = p.kind === 'graph' ? p.nodes[k].s === 2 : s.mark.has(k); if (on && !o.on) o.glow = 1; o.on = on });
      if (p.kind === 'bars' || p.kind === 'line') { const [lo, hi] = span(p.kind === 'line' && p.v2 ? [...p.v, ...p.v2] : p.v, p.max, p.limit); s.top = hold(s.top, hi, now); const low = Math.min(lo, 0); if (Number.isNaN(s.hi)) { s.hi = s.top.v; s.lo = low } s.was = [low] }
    });
  }
  private text(s: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'left', face = CODE) { const c = this.c; c.font = `${face === SAY ? '500 ' : ''}${size}px ${face}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(s, x, y) }
  /** Cuts a text in Commissioner to a width. */
  private clip(s: string, w: number, size: number) { const c = this.c; c.font = `500 ${size}px ${SAY}`; if (c.measureText(s).width <= w) return s; let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c.measureText(cut(s, m)).width <= w) lo = m; else hi = m - 1 } return lo > 1 ? cut(s, lo) : '' }
  private dash(x: number, y: number, x2: number, y2: number, fill: string, d = [4, 4], w = 1) { const c = this.c; c.strokeStyle = fill; c.lineWidth = w; c.setLineDash(d); c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]) }
  /** The three signs that never depend on colour: a cross is bad, a small arrow below is a mark, a ring is active. */
  private cross(x: number, y: number, r: number, fill = INK.ember, w = 1.6) { const c = this.c; c.strokeStyle = fill; c.lineWidth = w; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke() }
  private arrow(x: number, y: number, r = 3.5) { const c = this.c; c.fillStyle = INK.mark; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r, y + r + 1); c.lineTo(x - r, y + r + 1); c.fill() }
  private halo(o: Item, x: number, y: number, w: number, h: number, fill = INK.mark) { o.glow = this.ease2(o.glow); if (!o.glow) return; const c = this.c, a = c.globalAlpha, g = 5 * o.glow; c.globalAlpha = a * .3 * o.glow; c.fillStyle = fill; c.beginPath(); c.roundRect(x - g, y - g, w + 2 * g, h + 2 * g, 4 + g); c.fill(); c.globalAlpha = a }
  private ease2(g: number) { if (g < .02) return 0; this.moving = true; return this.still.matches ? 0 : g * (1 - this.f * .4) } // a glow fades more slowly than things move
  /** The label in up to five lines, and the number that stands at the end of the first. */
  private label(p: Panel, W: number, most = 5) {
    const c = this.c, size = W < 240 ? 12 : 13, now = p.kind === 'line' && p.v.length ? fmt(p.v[p.v.length - 1]) : '', note = [now, 'limit' in p && p.limit !== undefined ? `${'least' in p && p.least ? 'at least' : 'limit'} ${fmt(p.limit)}` : ''].filter(Boolean).join(', ');
    c.font = `500 ${size}px ${SAY}`; return { size, now, note, lines: wrap(p.label, note ? W - 10 - note.length * WIDE * 12 : W, W, s => c.measureText(s).width, most) };
  }
  private head(s: Slot, two: number) {
    const W = this.lay.W, { size, now, note, lines } = this.label(s.p, W, two + 1), y = -12 - MORE * two;
    lines.forEach((l, i) => this.text(l, 0, y + i * MORE, size, INK.dim, 'left', SAY)); if (note) this.text(note, W, y, 12, now ? INK.text : INK.dim, 'right');
  }
  private none(s = 'Empty') { this.text(s, 0, 11, 12.5, INK.dim, 'left', SAY) }
  private cells(s: Slot, p: Extract<Panel, { kind: 'cells' }>) {
    if (!p.v.length) return this.none(); const c = this.c, W = this.lay.W, [num, str] = lens(p.v), want = fitCells(p.v.length, num, str, W, s.h + .5); s.tier = hold(s.tier, want.tier, this.last); const f = s.tier.v > want.tier ? fitCells(p.v.length, num, str, W, s.h + .5, s.tier.v) : want, base = c.globalAlpha; let push = 0;
    p.v.forEach((v, i) => {
      if (i % f.per === 0) push = 0; const o = s.it[i], x = i % f.per * (f.cw + f.gap), y = Math.floor(i / f.per) * (f.ch + f.foot); if (Number.isNaN(o.x)) { o.x = x + Math.max(16, push); o.y = y; o.w = f.cw } o.x = Math.min(o.x, x + 1.5 * f.cw); const far = Math.abs(o.y - y) > 4; if (far) { o.x = x + push; o.y = y; o.a = Math.min(o.a, .25) } // a cell that changes row fades in there and does not fly across the others
      push = o.x - x; o.x = this.ease(o.x, x, .3); o.y = this.ease(o.y, y, .3); o.w = this.ease(o.w, f.cw, .3); o.a = this.ease(o.a, s.dim.has(i) ? .42 : 1, .02); c.globalAlpha = base * o.a; const bad = s.bad.has(i), mark = s.mark.has(i), mid = o.x + o.w / 2, r = f.font ? 4 : Math.min(2, f.ch / 4);
      this.halo(o, o.x, o.y, o.w, f.ch); c.globalAlpha = base * o.a;
      if (v === null || v === undefined) { c.fillStyle = INK.line; if (f.ch > 6) c.fillRect(o.x + o.w * .25, o.y + f.ch - 3, o.w * .5, 1.5); else c.fillRect(o.x, o.y + f.ch - 1, o.w, 1) }
      else { c.fillStyle = f.font ? INK.slate : mark ? INK.mark : bad ? INK.ember : INK.line; c.beginPath(); c.roundRect(o.x, o.y, o.w, f.ch, r); c.fill(); if (f.font) this.text(typeof v === 'number' ? fmt(v) : cut(String(v), f.chars), mid, o.y + f.ch / 2 + .5, f.font, bad ? INK.ember : INK.text, 'center') }
      if (f.font && (mark || bad)) { c.strokeStyle = mark ? INK.mark : INK.ember; c.lineWidth = 1.5; c.beginPath(); c.roundRect(o.x + .75, o.y + .75, o.w - 1.5, f.ch - 1.5, r); c.stroke() }
      if (bad) { if (f.font) { c.fillStyle = INK.night; c.beginPath(); c.arc(o.x + o.w - 2, o.y + 2, 5, 0, 7); c.fill(); this.cross(o.x + o.w - 2, o.y + 2, 2.4) } else this.cross(mid, o.y + f.ch / 2, f.ch / 2 - .5, INK.hole, Math.max(1, f.ch / 7)) }
      if (mark) this.arrow(mid, o.y + f.ch + 1, Math.min(3.5, f.foot - 2));
    }); c.globalAlpha = base;
  }
  private scale(s: Slot) { const near = (s.top!.v - s.was[0]) * .003; s.hi = this.ease(s.hi, s.top!.v, near); s.lo = this.ease(s.lo, s.was[0], near); return s.hi - s.lo || 1 }
  private bars(s: Slot, p: Extract<Panel, { kind: 'bars' }>) {
    if (!p.v.length) return this.none(); const c = this.c, W = this.lay.W, n = p.v.length, f = fitBars(n, !!p.names, W, s.h), all = this.scale(s), base = c.globalAlpha, name = (i: number) => String(p.names?.[i] ?? ''), body = (bad: boolean, mark: boolean) => bad ? INK.ember : mark ? INK.mark : INK.line;
    for (let i = 0; i < n; i++) { const o = s.it[i]; if (Number.isNaN(o.x)) o.x = 0; o.v = this.ease(o.v, real(p.v[i]), all * .003); o.a = this.ease(o.a, 1, .02) }
    if (f.rows) {
      c.font = `500 12px ${SAY}`; const nw = Math.min(W * .42, Math.max(...p.v.map((_, i) => c.measureText(name(i)).width))) + 14, tw = Math.max(...p.v.map(x => fmt(x).length)) * WIDE * 12 + 8, bw = Math.max(10, W - nw - tw), X = (v: number) => nw + bw * (v - s.lo) / all, zero = X(0);
      for (let i = 0; i < n; i++) { const o = s.it[i], y = i * f.slot + f.slot / 2, bad = s.bad.has(i), mark = s.mark.has(i), x = X(o.v), x0 = Math.min(x, zero), w = Math.abs(x - zero); c.globalAlpha = base * o.a; this.text(this.clip(name(i), nw - 14, 12), 0, y + .5, 12, mark || bad ? INK.text : INK.dim, 'left', SAY); this.halo(o, x0, y - f.bar / 2, w, f.bar); c.fillStyle = INK.slate; c.fillRect(nw, y - .5, bw, 1); c.fillStyle = body(bad, mark); c.fillRect(x0, y - f.bar / 2, w, f.bar); if (!bad && !mark) { c.fillStyle = INK.text; c.fillRect(x - 1, y - f.bar / 2, 2, f.bar) } if (bad) this.cross(nw - 7, y, 3); else if (mark) { c.fillStyle = INK.mark; c.beginPath(); c.moveTo(nw - 4, y); c.lineTo(nw - 9, y - 3.5); c.lineTo(nw - 9, y + 3.5); c.fill() } this.text(fmt(real(p.v[i])), W, y + .5, 12, bad ? INK.ember : INK.text, 'right') }
      c.globalAlpha = base; if (p.limit !== undefined) this.dash(X(p.limit), 0, X(p.limit), n * f.slot, INK.text, [3, 3]); return;
    }
    const wide = Math.max(...p.v.map(x => fmt(x).length)) * WIDE * 10.5 + 3 <= f.slot, long = p.names ? Math.max(...p.v.map((_, i) => name(i).length)) : 0, all2 = long > 0 && long * 6.2 + 4 <= f.slot, foot = long && s.h > 44 ? 20 : FOOT, up = wide ? 14 : s.bad.size ? 9 : 2, tall = Math.max(8, s.h - foot - up), Y = (v: number) => up + tall * (s.hi - v) / all, zero = Y(0);
    c.fillStyle = INK.line; c.fillRect(0, zero, Math.min(W, n * f.slot), 1);
    for (let i = 0; i < n; i++) {
      const o = s.it[i], x = i * f.slot + (f.slot - f.bar) / 2, mid = x + f.bar / 2, y = Y(o.v), top = Math.min(y, zero), h = Math.abs(y - zero), bad = s.bad.has(i), mark = s.mark.has(i), under = o.v < 0; c.globalAlpha = base * o.a; this.halo(o, x, top, f.bar, h);
      c.fillStyle = body(bad, mark); c.fillRect(x, top, f.bar, h); if (!bad && !mark && h > .5) { c.fillStyle = INK.text; c.fillRect(x, under ? y - 1.5 : y, f.bar, 1.5) }
      if (bad) { const r = Math.min(3, Math.max(1.5, f.bar / 2)); if (wide && !mark) this.cross(mid, up + tall + 5, 2.4, INK.ember, 1.4); else if (wide && h > 12) this.cross(mid, top + h / 2, r, INK.hole); else if (!wide) this.cross(mid, Math.max(r + 1, under ? zero - r - 3 : top - r - 3), r, INK.ember, 1.3) }
      if (mark) this.arrow(mid, up + tall + 2, Math.min(3.5, Math.max(2, f.slot / 2)));
    }
    c.globalAlpha = base; if (p.limit !== undefined) this.dash(0, Y(p.limit), W, Y(p.limit), INK.text, [3, 3]);
    if (wide) p.v.forEach((v, i) => { const o = s.it[i], t = fmt(real(v)), x = (i + .5) * f.slot, y = Math.max(6, (o.v < 0 ? zero : Y(o.v)) - 7.5), w = t.length * WIDE * 10.5 + 3; if (p.limit !== undefined && Math.abs(Y(p.limit) - y) < 6) { c.fillStyle = INK.night; c.fillRect(x - w / 2, Y(p.limit) - 1, w, 2) } this.text(t, x, y, 10.5, s.bad.has(i) ? INK.ember : INK.text, 'center') });
    if (foot > FOOT) { let end = -9; const order = p.v.map((_, i) => i).filter(i => all2 || s.bad.has(i) || s.mark.has(i)); for (const i of order) { const t = this.clip(name(i), all2 ? f.slot : 90, 11), w = c.measureText(t).width, x = Math.min(W - w, Math.max(0, (i + .5) * f.slot - w / 2)); if (!t || x < end + 6) continue; end = x + w; this.text(t, x, s.h - 6, 11, all2 && !s.bad.has(i) && !s.mark.has(i) ? INK.dim : INK.text, 'left', SAY) } } // if not every name fits, only the marked and the bad ones are named
  }
  private grid(s: Slot, p: Extract<Panel, { kind: 'grid' }>) {
    if (!p.v.length) return this.none(); const c = this.c, f = fitGrid(p.v.length, p.w, this.lay.W, s.h), g = f.s > 7 ? 1.5 : f.s > 4 ? 1 : .4, base = c.globalAlpha;
    const one = (v: number, x: number, y: number) => { const w = f.s - g; if (v === 5) { c.fillStyle = INK.hole; c.fillRect(x, y, w, w); if (w > 5) { c.strokeStyle = INK.line; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + w); c.lineTo(x + w, y); c.stroke() } return } c.fillStyle = v === 1 ? '#a5bdc48c' : v === 2 ? INK.lamp : v === 3 ? INK.ember : INK.slate; c.fillRect(x, y, w, w); if (v === 4) { c.fillStyle = INK.mark; const q = w * .22; c.fillRect(x + q, y + q, w - 2 * q, w - 2 * q) } else if (v === 2 && w > 5) { c.fillStyle = INK.night; c.beginPath(); c.arc(x + w / 2, y + w / 2, w * .17, 0, 7); c.fill() } else if (v === 3 && w > 3) this.cross(x + w / 2, y + w / 2, w * .28, INK.hole, Math.max(1, w / 7)) };
    p.v.forEach((v, i) => { const x = i % f.cols * f.s, y = Math.floor(i / f.cols) * f.s; if (s.t[i] < 1) { one(s.was[i], x, y); s.t[i] = this.ease(s.t[i], 1, .03); c.globalAlpha = base * s.t[i]; one(v, x, y); if (v === 2 && s.few && s.t[i] < 1) { c.globalAlpha = base * .35 * (1 - s.t[i]); c.fillStyle = INK.lamp; c.fillRect(x - 3, y - 3, f.s + 6, f.s + 6) } c.globalAlpha = base } else one(v, x, y) });
  }
  private graph(s: Slot, p: Extract<Panel, { kind: 'graph' }>) {
    const n = p.nodes.length; if (!n) return this.none(); const c = this.c, W = this.lay.W, small = p.nodes.every(q => (q.name ?? '').length <= 2), r = Math.min(s.h / 9, n > 40 ? 3.5 : n > 20 ? 4.5 : small && p.nodes.some(q => q.name) ? 9 : 6), px = r + 6, base = c.globalAlpha, inside = small && r >= 7;
    const top = r + 3, tall = s.h - top - r - (inside || s.h < 60 ? 3 : 13), tone = [INK.line, INK.dim, INK.lamp, INK.ember, INK.mark];
    p.nodes.forEach((q, i) => { const o = s.it[i], x = px + Math.min(1, Math.max(0, real(q.x))) * (W - 2 * px), y = top + Math.min(1, Math.max(0, real(q.y))) * tall; if (Number.isNaN(o.x)) { o.x = x; o.y = y } o.x = this.ease(o.x, x, .3); o.y = this.ease(o.y, y, .3); o.a = this.ease(o.a, 1, .02) });
    const seen: Box[] = p.nodes.map((_, i) => { const o = s.it[i]; return [o.x - r, o.y - r, o.x + r, o.y + r] }), free = (b: Box) => b[0] >= 0 && b[2] <= W && b[1] >= -2 && b[3] <= s.h + 2 && !seen.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    const order = [0, 1, 4, 2, 3], es = p.edges.filter(e => s.it[e.a] && s.it[e.b]).sort((a, b) => order.indexOf(a.s ?? 0) - order.indexOf(b.s ?? 0)); for (const e of es) { const a = s.it[e.a], b = s.it[e.b], k = e.s ?? 0; this.dash(a.x, a.y, b.x, b.y, tone[k], k === 3 ? [3, 4] : [], k === 2 ? 2.6 : k ? 1.7 : 1.2) }
    if (p.arrows) for (const e of es) { const a = s.it[e.a], b = s.it[e.b], k = e.s ?? 0, dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy), h = Math.min(7, r + 2); if (far < 2 * r + h) continue; const ux = dx / far, uy = dy / far, x = b.x - ux * (r + 1), y = b.y - uy * (r + 1); c.fillStyle = k ? tone[k] : INK.dim; c.beginPath(); c.moveTo(x, y); c.lineTo(x - ux * h - uy * h * .5, y - uy * h + ux * h * .5); c.lineTo(x - ux * h + uy * h * .5, y - uy * h - ux * h * .5); c.fill() }
    p.nodes.forEach((q, i) => {
      const o = s.it[i], k = q.s ?? 0; c.globalAlpha = base * o.a; this.halo(o, o.x - r, o.y - r, 2 * r, 2 * r, INK.lamp); c.beginPath(); c.arc(o.x, o.y, r, 0, 7); c.fillStyle = k ? tone[k] : INK.slate; c.fill(); if (!k) { c.strokeStyle = INK.dim; c.lineWidth = 1.2; c.stroke() } else if (k === 2) { c.strokeStyle = INK.lamp; c.lineWidth = 1.3; c.beginPath(); c.arc(o.x, o.y, r + 3, 0, 7); c.stroke() }
      if (inside && q.name) this.text(q.name, o.x, o.y + .5, 11, k ? INK.hole : INK.text, 'center'); if (k === 3) inside ? this.cross(o.x + r, o.y - r, 2.6) : this.cross(o.x, o.y, r * .45, INK.hole, Math.max(1.2, r / 4)); else if (k === 4 && !inside && r > 4) { c.fillStyle = INK.hole; c.beginPath(); c.arc(o.x, o.y, r * .35, 0, 7); c.fill() }
    }); c.globalAlpha = base;
    if (!inside) for (const i of p.nodes.map((_, i) => i).sort((a, b) => +((p.nodes[b].s ?? 0) % 4 > 1) - +((p.nodes[a].s ?? 0) % 4 > 1) || a - b)) { const q = p.nodes[i], o = s.it[i]; if (!q.name) continue; const t = this.clip(q.name, 84, 11), w = c.measureText(t).width; const spots = [[o.x - w / 2, o.y + r + 8], [o.x + r + 5, o.y], [o.x - r - 5 - w, o.y], [o.x - w / 2, o.y - r - 8], [o.x + r + 1, o.y + r + 5], [o.x - r - 1 - w, o.y + r + 5], [o.x + r + 1, o.y - r - 5], [o.x - r - 1 - w, o.y - r - 5]].map(([x, y]) => [Math.min(W - w - 1, Math.max(1, x)), y]), box = ([x, y]: number[]): Box => [x - 1, y - 6, x + w + 1, y + 6];
      const open = spots.filter(q => free(box(q))), spot = open.find(q => !es.some(e => crosses(box(q), s.it[e.a].x, s.it[e.a].y, s.it[e.b].x, s.it[e.b].y))) ?? open[0]; if (!spot) continue; const b = box(spot), over = es.some(e => crosses(b, s.it[e.a].x, s.it[e.a].y, s.it[e.b].x, s.it[e.b].y)); if (over && n > 16 && (q.s ?? 0) % 4 < 2) continue; seen.push(b); if (over) { c.fillStyle = INK.night; c.fillRect(b[0], b[1], w + 2, 12) } this.text(t, spot[0], spot[1], 11, (q.s ?? 0) % 4 > 1 ? INK.text : INK.dim, 'left', SAY) } // names that would overlap are left out, active and bad ones go first, and in a crowd only those may cover a road
    if (es.length <= 24) for (const e of es) if (e.w !== undefined) { const a = s.it[e.a], b = s.it[e.b], t = fmt(e.w), w = t.length * WIDE * 10.5 + 4, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, box: Box = [x - w / 2, y - 6, x + w / 2, y + 6]; if (!free(box)) continue; seen.push(box); c.fillStyle = INK.night; c.fillRect(box[0], box[1], w, 12); this.text(t, x, y + .5, 10.5, e.s === 2 ? INK.lamp : INK.dim, 'center') }
  }
  private line(s: Slot, p: Extract<Panel, { kind: 'line' }>) {
    const n = p.v.length, n2 = p.v2?.length ?? 0; if (!n && !n2) return this.none(); const c = this.c, W = this.lay.W - 5, all = this.scale(s), step = W / Math.max(1, n - 1, n2 - 1), tall = s.h - 8, Y = (v: number) => 4 + tall * (s.hi - v) / all;
    c.fillStyle = INK.line; c.fillRect(0, Y(0), W, 1); if (p.limit !== undefined) this.dash(0, Y(p.limit), W, Y(p.limit), INK.text, [3, 3]); c.lineJoin = 'round';
    if (n2) { c.strokeStyle = INK.mark; c.lineWidth = 1.3; c.setLineDash([5, 3]); c.beginPath(); p.v2!.forEach((v, i) => c.lineTo(i * step, Y(real(v)))); c.stroke(); c.setLineDash([]) }
    if (!n) return; s.it.forEach((o, i) => { const x = n === 1 ? W : i * step, v = real(p.v[i]); if (Number.isNaN(o.x)) { o.x = x; o.v = v } o.x = this.ease(o.x, x, .3); o.v = this.ease(o.v, v, all * .003) });
    c.strokeStyle = INK.text; c.lineWidth = 1.8; c.beginPath(); for (const o of s.it) c.lineTo(o.x, Y(o.v)); c.stroke(); const e = s.it[n - 1], v = real(p.v[n - 1]), over = p.limit !== undefined && (p.least ? v < p.limit : v > p.limit); if (over) this.cross(e.x, Y(e.v), 3.5); else { c.fillStyle = INK.lamp; c.beginPath(); c.arc(e.x, Y(e.v), 3.2, 0, 7); c.fill() }
  }
}
