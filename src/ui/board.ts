import type { Panel } from '../sim/run.ts';
/** Draws what a night's view() returns. */
export class Board { el: HTMLElement; constructor(el: HTMLElement) { this.el = el } show(p: Panel[]) { this.el.textContent = p.map(x => x.label).join(' ') } }
