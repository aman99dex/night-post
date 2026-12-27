// "Watch it work": the broken version and the player's own, side by side on one clock.
import type { Film, Take } from '../sim/film.ts'; import type { Night, Result } from '../sim/run.ts'; import { Board } from './board.ts';
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E, LONG = 14000, still = matchMedia('(prefers-reduced-motion: reduce)');
let boards: Board[] = [], worker: Worker | null = null, film: Film | null = null, at = 0, playing = false, last = 0, names: [string, string] = ['', ''];

const ended = (r: Result) => r.ok ? 'It held.' : r.why.includes(':') ? `It stopped. ${r.why}` : r.why === 'stuck' ? 'It went round in circles.' : r.why === 'ended' ? 'It finished too early.' : r.extra ? `${r.extra}.` : `${r.why === 'dawn' ? 'Dawn came first.' : 'Too many went wrong.'} ${r.good} of ${r.total} made it.`;
function draw() {
  const f = film!; $<HTMLInputElement>('reel').value = String(at); $('play').textContent = playing ? 'Pause' : at >= 1 ? 'Play again' : 'Play';
  ([f.before, f.after] as Take[]).forEach((t, k) => {
    const n = t.shots.length - 1, s = t.shots[Math.round(at * n)], over = at * f.end >= t.res.now; boards[k].show(s.panels);
    $('count' + k).textContent = `${names[0]} ${s.good}. ${names[1]} ${s.bad}.`; const e = $('end' + k), first = t.res.first; e.className = over ? t.res.ok ? 'held' : 'broke' : '';
    e.textContent = over ? ended(t.res) : first && at * f.end >= first.at ? `First mistake: ${first.why}.` : '';
  });
}
function turn(now: number) {
  if (!playing || !$<HTMLDialogElement>('film').open) { playing = false; return } at = Math.min(1, at + Math.min(100, now - last) / LONG); last = now; if (at >= 1) playing = false; draw(); if (playing) requestAnimationFrame(turn);
}
const roll = () => { if (!film) return; if (at >= 1) at = 0; playing = true; last = performance.now(); requestAnimationFrame(turn); draw() };
const quit = () => { worker?.terminate(); worker = null; playing = false; film = null };

export function see(x: Night, code: string, lib: string) {
  if (!boards.length) {
    boards = [new Board($('show0')), new Board($('show1'))]; $('play').onclick = () => { if (playing) { playing = false; draw() } else roll() }; $('reel').oninput = () => { playing = false; at = +$<HTMLInputElement>('reel').value; draw() };
    $('breaks').onclick = () => { const b = film!.before.res; playing = false; at = Math.max(0, Math.min(1, (b.first?.at ?? b.now) / film!.end)); draw() }; $('filmx').onclick = () => $<HTMLDialogElement>('film').close(); $('film').addEventListener('close', quit);
  }
  quit(); at = 0; names = [x.words?.[0] ?? 'On time', x.words?.[1] ?? 'Late or lost']; $('filmh').textContent = x.card.name; $('filmp').textContent = x.card.plain; $('reelbox').hidden = true; $('wait').hidden = false; $('wait').textContent = 'Playing both versions of the night...';
  for (const k of [0, 1]) { boards[k].show([]); $('count' + k).textContent = $('end' + k).textContent = '' } $<HTMLDialogElement>('film').showModal();
  const w = worker = new Worker(new URL('../filmer.ts', import.meta.url), { type: 'module' }), fail = (why: string) => { $('wait').textContent = `This one cannot be played: ${why}` };
  w.onerror = e => fail(e.message); w.onmessage = ({ data }) => { w.terminate(); if (w !== worker) return; worker = null; if (data.why) return fail(data.why); film = data; $('wait').hidden = true; $('reelbox').hidden = false; draw(); if (!still.matches) roll(); $('play').focus() };
  w.postMessage({ night: x.id, code, lib });
}
