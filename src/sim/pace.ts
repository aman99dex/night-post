import { Run, type Night } from './run.ts';
export type Pace = { rate: number; quiet: number; tail: number };
/** How many ticks a second (`rate`) show this wave well, and `tail` for after the tick `quiet`, when nothing more happens: that part takes at most five seconds. The wave is played once unseen to learn how long it is, for at most `ms`: the same code and seed always end the same way.
 *  A wave lasts 16, 20 or 26 seconds, and less when little happens in it. If the quiet beginning is long, it takes at most three seconds. */
export function pace(x: Night, wave: number, seed: number, code: string, lib = '', ms = 500): Pace {
  const r = new Run(x, wave, seed, code, lib), stop = performance.now() + ms; let end = 0; while (!r.step(Infinity, 20000) && performance.now() < stop);
  if (r.over) { const last = r.ev.at(-1)?.at ?? 0; end = last > r.vm.now * .02 ? Math.min(r.vm.now, last * 1.1) : r.vm.now } else end = r.L.length ? r.L.at(-1)!.at + 400 : r.dawn * .8; // nothing to see after the last event: do not slow or speed the wave for it
  const rate = Math.max(1, end / Math.min([16, 20, 26][wave], 5 + r.total)); return { rate, quiet: end, tail: Math.max(rate, (r.vm.now - end) / 5) };
}
