// The player's record: reading it, writing it, and what it says about each night. No DOM here except the backup download, so Node can test it.
import { ACTS, NIGHTS } from '../sim/nights.ts';

export type Won = { best: number; at: number; next: number; reps: number; runs: number[]; /** The newest code that won. */ code?: string };
export type Size = 'small' | 'medium' | 'large';
export type Save = { v: 2; night: string; code: Record<string, string>; lib: string; won: Record<string, Won>; hints: Record<string, number>; fails: Record<string, number>; kept: Record<string, string>; tried: Record<string, string>; read: Record<string, boolean>; muted: boolean;
  /** The player's own explanation of each night. */ words: Record<string, string>; /** The letter written at the very end. */ letter: string; size: Size; volume: number };
export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export const KEY = 'night-post', BROKEN = 'night-post-broken', BEFORE = 'night-post-before-restore', TAB = 'night-post-tab';

export const fresh = (): Save => ({ v: 2, night: NIGHTS[0].id, code: {}, lib: '# Functions you want to keep. Use them on any night:\n# from lib import my_function\n', won: {}, hints: {}, fails: {}, kept: {}, tried: {}, read: {}, muted: false, words: {}, letter: '', size: 'medium', volume: 1 });

const plain = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x), num = (x: any): x is number => typeof x === 'number' && Number.isFinite(x), str = (x: any) => typeof x === 'string', bool = (x: any) => typeof x === 'boolean';
const MAPS: [keyof Save, (x: any) => boolean][] = [['code', str], ['won', x => plain(x) && num(x.best)], ['hints', num], ['fails', num], ['kept', str], ['tried', str], ['read', bool], ['words', str]];
const ONES: [keyof Save, (x: any) => boolean][] = [['night', str], ['lib', str], ['muted', bool], ['letter', str], ['size', x => ['small', 'medium', 'large'].includes(x)], ['volume', x => num(x) && x >= 0 && x <= 1]];
/** Turns any version into today's save. Keeps every part that makes sense, and `dropped` says whether something did not. Throws if it is not a save at all.
 *  Version 1 numbered the nights. Version 2 names them, so new nights can be added anywhere. */
export function read(raw: any): { save: Save; dropped: boolean } {
  if (!plain(raw)) throw new Error('not a save'); const x = { ...raw }; let dropped = false;
  if (x.v === 1) {
    const id = (k: any) => ACTS[0].nights[k]?.id;
    for (const [f] of MAPS) if (x[f] === undefined || plain(x[f])) x[f] = Object.fromEntries(Object.entries(x[f] ?? {}).filter(([k]) => id(k)).map(([k, v]) => [id(k), v])); x.night = id(x.night) ?? NIGHTS[0].id; x.v = 2;
  }
  if (x.v !== 2 || !plain(x.code)) throw new Error('not a save');
  for (const [f, ok] of MAPS) if (x[f] === undefined) delete x[f]; else if (!plain(x[f])) { dropped = true; delete x[f] } else { const all = Object.entries(x[f]), good = all.filter(([, v]) => ok(v)); dropped ||= good.length < all.length; x[f] = Object.fromEntries(good) }
  for (const [f, ok] of ONES) if (x[f] !== undefined && !ok(x[f])) { dropped ||= f === 'lib' || f === 'letter'; delete x[f] } else if (x[f] === undefined) delete x[f];
  for (const [k, { code, ...w }] of Object.entries<any>(x.won ?? {})) x.won[k] = { ...w, ...(str(code) ? { code } : {}), at: num(w.at) ? w.at : 0, next: num(w.next) ? w.next : 0, reps: num(w.reps) ? w.reps : 0, runs: Array.isArray(w.runs) ? w.runs.filter(num) : [] };
  return { save: { ...fresh(), ...x }, dropped };
}
export const upgrade = (x: any): Save => read(x).save;

/** Keeps a text under `key`, or `key-2`, `key-3`..., never on top of a different one. Returns where it is, or '' if the browser has no room. */
export function keep(s: Store, key: string, text: string): string {
  try { for (let n = 1; ; n++) { const k = n > 1 ? `${key}-${n}` : key, old = s.getItem(k); if (old === text) return k; if (old === null) { s.setItem(k, text); return k } } } catch { return '' }
}
/** Before a whole save is replaced: keeps it, and the one kept before it. False if there is no room. */
export function setAside(s: Store, text: string): boolean { try { const old = s.getItem(BEFORE); if (old && old !== text) s.setItem(BEFORE + '-2', old); s.setItem(BEFORE, text); return true } catch { return false } }
/** Reads the save. If any of it is broken, the exact old text is kept first and returned as `broken`. `safe` is false when it could not be kept: then nothing may be written over it. */
export function load(s: Store): { save: Save; broken: string; safe: boolean } {
  const text = s.getItem(KEY); if (!text) return { save: fresh(), broken: '', safe: true };
  let save = fresh(), bad = true; try { const r = read(JSON.parse(text)); save = r.save; bad = r.dropped } catch { /* handled below: the text is kept */ }
  return bad ? { save, broken: text, safe: !!keep(s, BROKEN, text) } : { save, broken: '', safe: true };
}
/** The newest tab owns the save. Any other tab that tries to write is told so, and changes nothing. */
export function claim(s: Store, me: string) { try { s.setItem(TAB, me) } catch { /* write() will report it */ } }
export function write(s: Store, me: string, S: Save): 'ok' | 'other' | 'full' {
  try { const o = s.getItem(TAB); if (o && o !== me) return 'other'; s.setItem(KEY, JSON.stringify(S)); return 'ok' } catch { return 'full' }
}
export function download(text: string, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `${name}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
export const backup = (S: Save) => download(JSON.stringify(S, null, 1), 'night-post');

// ---------- what the save says ----------
type Act = (typeof ACTS)[number];
export const actOf = (id: string): Act => ACTS.find(a => a.nights.some(n => n.id === id)) ?? ACTS[0];
/** Every act is open from the start. Inside an act the nights open one by one, because each builds on the one before. */
export const isOpen = (S: Save, id: string) => { const a = ACTS.find(a => a.nights.some(n => n.id === id)); return !!a && (!!S.won[id] || a.nights.slice(0, a.nights.findIndex(n => n.id === id)).every(n => S.won[n.id])) };
export const nextIn = (S: Save, a: Act) => a.nights.find(n => !S.won[n.id]);
export const isDue = (S: Save, id: string, now = Date.now()) => !!S.won[id] && S.won[id].next < now;
/** Up to three flickering nights in a mixed order. The ones already chosen stay until they are repaired. */
export function repairs(S: Save, before: string[], now = Date.now(), rnd: () => number = Math.random): string[] {
  const due = NIGHTS.map(n => n.id).filter(id => isDue(S, id, now)), out = before.filter(id => due.includes(id)).slice(0, 3), rest = due.filter(id => !out.includes(id));
  while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]); return out;
}

const fmt = (n: number) => Math.round(n).toLocaleString('en');
/** A small line of this night's past runs. Lower is better. Empty with fewer than two runs. */
export function chart(runs: number[], best: number, par: number, unit: string): string {
  if (runs.length < 2) return ''; const W = 480, H = 110, P = 9, lo = Math.min(par, best, ...runs), hi = Math.max(par, best, ...runs), X = (i: number) => P + i / (runs.length - 1) * (W - 2 * P), Y = (v: number) => H - P - (hi > lo ? (v - lo) / (hi - lo) : .5) * (H - 2 * P), f = (n: number) => n.toFixed(1), at = runs.lastIndexOf(best);
  const words = `Your last ${runs.length} runs, oldest first, in ${unit}: ${runs.map(fmt).join(', ')}. Your best is ${fmt(best)}. The house record is ${fmt(par)}.`;
  return `<figure class="runs"><figcaption>Getting faster: your last ${runs.length} runs. Lower is better.</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${words}"><line class="house" x1="0" x2="${W}" y1="${f(Y(par))}" y2="${f(Y(par))}"/><polyline points="${runs.map((v, i) => f(X(i)) + ',' + f(Y(v))).join(' ')}"/>${runs.map((v, i) => `<g class="run${i === at ? ' best' : ''}"><title>Run ${i + 1}: ${fmt(v)} ${unit}</title><circle class="hit" cx="${f(X(i))}" cy="${f(Y(v))}" r="12"/><circle cx="${f(X(i))}" cy="${f(Y(v))}" r="${i === at ? 6 : 4}"/></g>`).join('')}</svg><p class="key"><span><i class="k-best"></i>Your best ${fmt(best)}</span><span><i class="k-house"></i>House record ${fmt(par)}</span></p></figure>`;
}
