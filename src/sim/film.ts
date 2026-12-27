// Plays one wave twice, with the code the night started with and with the code that won it, and keeps the board at the same moments of both.
import { Run, play, HIDDEN, type Night, type Panel, type Result } from './run.ts';

export type Shot = { good: number; bad: number; panels: Panel[] };
export type Take = { shots: Shot[]; res: Result };
export type Film = { end: number; before: Take; after: Take };

/** `n` moments from the start to `end`. A run that is over early keeps its last board. */
function shoot(x: Night, wave: number, seed: number, code: string, lib: string, end: number, n: number): Take {
  const r = new Run(x, wave, seed, code, lib), shots: Shot[] = [];
  for (let i = 0; i < n; i++) {
    if (r.over && i) { shots.push(shots[i - 1]); continue }
    const to = i === n - 1 ? Infinity : end * i / (n - 1); while (!r.step(to, 1e7) && r.vm.now < to);
    shots.push({ good: r.good, bad: x.bad?.(r) ?? r.late + r.lost, panels: structuredClone(x.view?.(r) ?? []) });
  }
  return { shots, res: r.res! };
}
/** Shows the first wave that the starting code loses, tonight or on one of the other nights it is checked against. Throws SyntaxErr if `code` cannot be read. */
export function film(x: Night, code: string, lib = '', n = 150): Film {
  let wave = 0, seed = 1, b = play(x, 0, 1, x.start); while (b.ok && wave < 2) b = play(x, ++wave, 1, x.start);
  for (const s of HIDDEN) { if (!b.ok) break; b = play(x, 2, seed = s, x.start) }
  const end = Math.max(b.now, play(x, wave, seed, code, lib).now);
  return { end, before: shoot(x, wave, seed, x.start, '', end, n), after: shoot(x, wave, seed, code, lib, end, n) };
}
