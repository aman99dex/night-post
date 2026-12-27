import { Run, HIDDEN, play, type Ev } from './sim/run.ts';
import { byId } from './sim/nights.ts';
import { SyntaxErr } from './lang/parse.ts';
type Job = { night: string; code: string; lib: string; wave: number };
let job: Job | null = null, run: Run | null = null, speed = 0, paused = false, target = 0, last = 0, heatAt = 0, token = 0, outSent = 0;
const post = (m: any) => (self as any).postMessage(m);
const rate = () => { if (speed) return speed * 60; const r = run!, end = r.L.length ? r.L[r.L.length - 1].at + 400 : r.dawn * .8; return Math.max(60, end / [16, 20, 26][r.wave]) }; // 0 = pick a pace that shows the whole wave
function start(wave: number) {
  try { run = new Run(byId(job!.night)!, wave, 1, job!.code, job!.lib) } catch (e) { if (e instanceof SyntaxErr) { post({ t: 'syntax', msg: e.message, line: e.line }); job = null; return } throw e }
  target = 0; outSent = 0; last = performance.now(); post({ t: 'wave', wave, total: run.total, need: Math.ceil(run.total * run.night.need[wave]), desk: !!run.world.desk }); const my = ++token; setTimeout(() => tick(my), 0);
}
function thin(ev: Ev[]): Ev[] { if (ev.length <= 160) return ev; const big = ev.filter(e => e.k === 'strike' || e.k === 'crash'), n = ev.length / 160; const r: Ev[] = []; for (let i = 0; i < 160; i++) r.push(ev[Math.floor(i * n)]); return [...r.filter(e => e.k !== 'strike' && e.k !== 'crash'), ...big.slice(0, 3)] }
function frame(final = false) {
  const r = run!, now = performance.now(), ev = r.ev, counts: Record<string, number> = {}; for (const e of ev) counts[e.k] = (counts[e.k] || 0) + 1; r.ev = [];
  const m: any = { t: 'frame', now: r.vm.now, dawn: r.dawn, line: r.vm.file === 'main' ? r.vm.line : 0, tray: r.tray.length, good: r.good, late: r.late, lost: r.lost, total: r.total, coming: r.L.length - r.nextL, ev: thin(ev), counts, desk: r.world.desk?.size, bad: r.night.bad?.(r) ?? r.late + r.lost, panels: r.night.view?.(r), out: r.out.slice(outSent, outSent + 200) }; outSent = r.out.length;
  if (final || now - heatAt > 250) { heatAt = now; m.heat = [...r.heat] } post(m);
}
function tick(my: number) {
  if (my !== token || !run || !job) return; const now = performance.now(); if (paused) { last = now; setTimeout(() => tick(my), 40); return }
  target += Math.min(100, now - last) / 1000 * rate(); last = now; let over = false; const stop = now + 12;
  while (!over && run.vm.now < target && performance.now() < stop) over = run.step(Math.min(target, run.vm.now + 20000), 40000);
  if (run.vm.now < target - rate() * .25) target = run.vm.now + rate() * .25; // slow machine: do not build up debt
  frame(over); if (!over) { setTimeout(() => tick(my), Math.max(0, 16 - (performance.now() - now))); return }
  const res = run.res!; post({ t: 'end', wave: run.wave, res, heat: [...run.heat] });
  if (!res.ok) { job = null; return } if (run.wave < 2) { const w = run.wave + 1; setTimeout(() => { if (my === token && job) start(w) }, 1500); return }
  const j = job; setTimeout(() => { if (my !== token) return; const rs = HIDDEN.map(s => play(byId(j.night)!, 2, s, j.code, j.lib)), bad = rs.find(r => !r.ok); post({ t: 'night', ok: !bad, res: bad, busy: Math.round(rs.reduce((a, r) => a + r.busy, 0) / rs.length) }); job = null }, 60);
}
self.onmessage = (e: MessageEvent) => { const m = e.data; if (m.t === 'run') { job = m.job; paused = false; start(m.job.wave) } else if (m.t === 'speed') speed = m.v; else if (m.t === 'pause') paused = m.v; else if (m.t === 'stop') { token++; job = null; run = null } };
