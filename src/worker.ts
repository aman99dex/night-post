import { Run, HIDDEN, play, type Ev, type Result } from './sim/run.ts';
import { pace, type Pace } from './sim/pace.ts';
import { byId } from './sim/nights.ts';
import { SyntaxErr } from './lang/parse.ts';
/** `id` comes back on every message, so the page can ignore a run it has already left. With `at`, one lost wave is played again, slowly, from just before that moment. */
export type Job = { id: number; night: string; code: string; lib: string; wave: number; seed?: number; at?: number };
let job: Job | null = null, run: Run | null = null, steady: Pace = { rate: 60, quiet: Infinity, tail: 60 }, speed = 0, paused = false, target = 0, last = 0, heatAt = 0, token = 0, outSent = 0, skipTo = 0, slow = 0, seen: number[] | null = null;
const post = (m: any) => (self as any).postMessage({ ...m, id: job?.id });
const auto = () => { const first = run!.L[0]?.at ?? 0; return !run!.nextL && first ? Math.max(steady.rate, first / 3) : run!.vm.now > steady.quiet ? steady.tail : steady.rate }; // at most three seconds of waiting for the first letter
const rate = () => speed > 8000 ? 1e12 : speed ? speed * 60 * Math.max(1, steady.rate / 5000) : slow || auto(); // the last step is as fast as the computer can, and a night of years moves faster at every step
const RUNUP = 12; // a slow replay starts this many events before the moment, and takes six seconds to reach it
function start(wave: number, from = 0) {
  try { run = new Run(byId(job!.night)!, wave, job!.seed ?? 1, job!.code, job!.lib) } catch (e) { if (e instanceof SyntaxErr) { post({ t: 'syntax', msg: e.message, line: e.line }); job = null; return } throw e }
  const at = job!.at; if (at === undefined) steady = pace(run.night, wave, job!.seed ?? 1, job!.code, job!.lib); seen = null; slow = 0; if (at === undefined) skipTo = 0; else if (from || at < 2) { skipTo = from; slow = Math.max(20, (at - from) / 6) } else { skipTo = at; seen = [] } // a replay goes through once unseen, to learn where to begin
  target = 0; outSent = 0; last = performance.now(); if (!seen) post({ t: 'wave', wave, total: run.total, need: Math.ceil(run.total * run.night.need[wave]), desk: !!run.world.desk, sys: !run.L.length }); const my = ++token; setTimeout(() => tick(my), 0);
}
/** The third number under the bar: what lies in the tray, or on nights without a tray, what is still open. */
const third = (r: Run) => { const w = r.night.words?.[2], open = r.total - r.good - (r.night.place === 'ridge' ? 0 : r.late + r.lost); return r.L.length && (!w || /tray|belt|gate|line/i.test(w)) ? r.tray.length : /come|yet/i.test(w ?? '') ? open : Math.max(0, open - (r.L.length - r.nextL)) };
function thin(ev: Ev[]): Ev[] { if (ev.length <= 160) return ev; const big = ev.filter(e => e.k === 'strike' || e.k === 'crash'), n = ev.length / 160; const r: Ev[] = []; for (let i = 0; i < 160; i++) r.push(ev[Math.floor(i * n)]); return [...r.filter(e => e.k !== 'strike' && e.k !== 'crash'), ...big.slice(0, 3)] }
function frame(final = false) {
  const r = run!, now = performance.now(), ev = r.ev, counts: Record<string, number> = {}; for (const e of ev) counts[e.k] = (counts[e.k] || 0) + 1; r.ev = [];
  const m: any = { t: 'frame', now: r.vm.now, dawn: r.dawn, line: r.vm.file === 'main' ? r.vm.line : 0, tray: r.tray.length, third: third(r), good: r.good, late: r.late, lost: r.lost, total: r.total, coming: r.L.length - r.nextL, ev: thin(ev), counts, desk: r.world.desk?.size, bad: r.night.bad?.(r) ?? r.late + r.lost, panels: r.night.view?.(r), out: r.out.slice(outSent, outSent + 200) }; outSent = r.out.length;
  if (final || now - heatAt > 250) { heatAt = now; m.heat = [...r.heat] } post(m);
}
/** Runs up to `skipTo` without showing anything. Works in short slices, so Stop is still heard. */
function skip(my: number) {
  const r = run!, stop = performance.now() + 30; let over = false; while (!over && r.vm.now < skipTo && performance.now() < stop) over = r.step(skipTo, 40000);
  if (seen) { for (const e of r.ev) if (e.at < job!.at! && e.at !== seen.at(-1)) seen.push(e.at); seen = seen.slice(-RUNUP) } r.ev = []; if (seen && (over || r.vm.now >= skipTo)) return start(r.wave, Math.max(1, Math.min(seen[0] ?? 0, job!.at! - 60) - 1));
  outSent = Math.max(0, r.out.length - 20); target = r.vm.now; last = performance.now(); if (over || r.vm.now >= skipTo) skipTo = 0; setTimeout(() => tick(my), 0);
}
function tick(my: number) {
  if (my !== token || !run || !job) return; if (skipTo) return skip(my); const now = performance.now(); if (paused) { last = now; setTimeout(() => tick(my), 40); return }
  target += Math.min(100, now - last) / 1000 * rate(); last = now; let over = run.over; const stop = now + 12;
  while (!over && run.vm.now < target && performance.now() < stop) over = run.step(Math.min(target, run.vm.now + 20000), 40000);
  if (run.vm.now < target - rate() * .25) target = run.vm.now + rate() * .25; // slow machine: do not build up debt
  frame(over); if (!over) { setTimeout(() => tick(my), Math.max(0, 16 - (performance.now() - now))); return }
  const res = run.res!; post({ t: 'end', wave: run.wave, seed: job.seed ?? 1, res, heat: [...run.heat] });
  if (!res.ok || job.at !== undefined) { job = null; return } if (run.wave < 2) { const w = run.wave + 1; setTimeout(() => { if (my === token && job) start(w) }, 1500); return }
  setTimeout(() => check(my, []), 60);
}
/** Tries the same code on other nights, one at a time. */
function check(my: number, done: Result[]) {
  if (my !== token || !job) return; const seed = HIDDEN[done.length], r = play(byId(job.night)!, 2, seed, job.code, job.lib); done.push(r);
  if (!r.ok) post({ t: 'night', ok: false, res: r, seed }); else if (done.length < HIDDEN.length) { setTimeout(() => check(my, done), 0); return } else post({ t: 'night', ok: true, busy: Math.round(done.reduce((a, r) => a + r.busy, 0) / done.length) }); job = null;
}
self.onmessage = (e: MessageEvent) => { const m = e.data; if (m.t === 'run') { job = m.job; paused = false; start(m.job.wave) } else if (m.t === 'speed') speed = m.v; else if (m.t === 'pause') paused = m.v; else if (m.t === 'stop') { token++; job = null; run = null } };
