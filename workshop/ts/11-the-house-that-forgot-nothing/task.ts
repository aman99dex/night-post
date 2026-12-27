import type { EventEmitter } from 'node:events';

export type Visitor = { name: string };
export type Page = { owner: string; goods: string; lines: string[]; scan: Uint8Array };

/** Serves one visitor. When there is a storm in the meantime, the work is told to stop. */
export async function serve(visitor: Visitor, harbour: EventEmitter, work: (stop: AbortSignal) => Promise<string>): Promise<string> {
  const controller = new AbortController();
  harbour.on('storm', () => controller.abort(new Error(`${visitor.name} has to wait, there is a storm`)));
  return work(controller.signal);
}

/** Counts the lines of the page that begin with its goods. Gives a function that says it later: "Tove: 2 x salt". */
export function receipt(page: Page): () => string {
  const count = page.lines.filter(line => line.startsWith(page.goods)).length;
  return () => `${page.owner}: ${count} x ${page.goods}`;
}

const notes = new Map<Visitor, string>();

/** Remembers something about a visitor, as long as the visitor is there. */
export function note(visitor: Visitor, text: string): void {
  notes.set(visitor, text);
}
export function noteOf(visitor: Visitor): string | undefined {
  return notes.get(visitor);
}
