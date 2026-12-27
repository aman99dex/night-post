import type { EventEmitter } from 'node:events';

export type Visitor = { name: string };
export type Page = { owner: string; goods: string; lines: string[]; scan: Uint8Array };

/** Serves one visitor. When there is a storm in the meantime, the work is told to stop. */
export async function serve(visitor: Visitor, harbour: EventEmitter, work: (stop: AbortSignal) => Promise<string>): Promise<string> {
  const controller = new AbortController();
  const onStorm = () => controller.abort(new Error(`${visitor.name} has to wait, there is a storm`));
  harbour.on('storm', onStorm);
  try { return await work(controller.signal); } finally { harbour.off('storm', onStorm); }
}

/** Counts the lines of the page that begin with its goods. Gives a function that says it later: "Tove: 2 x salt". */
export function receipt(page: Page): () => string {
  const count = page.lines.filter(line => line.startsWith(page.goods)).length;
  const owner = page.owner, goods = page.goods;
  return () => `${owner}: ${count} x ${goods}`;
}
const summary = (page: Page) => `${page.owner}: ${page.lines.filter(line => line.startsWith(page.goods)).length} x ${page.goods}`;
const saying = (text: string) => () => text;

const notes = new WeakMap<Visitor, string>();

/** Remembers something about a visitor, as long as the visitor is there. */
export function note(visitor: Visitor, text: string): void {
  notes.set(visitor, text);
}
export function noteOf(visitor: Visitor): string | undefined {
  return notes.get(visitor);
}
