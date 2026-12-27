import type { Readable, Writable } from 'node:stream';

/**
 * Reads lines like "Tern;1200" and writes a line "Tern 1200" for every ship with more than 1000 kilos.
 * Gives back how many lines it has written.
 */
export async function heavy(source: Readable, quay: Writable): Promise<number> {
  let text = '', written = 0;
  for await (const piece of source) text += piece;
  for (const line of text.split('\n')) {
    const [ship, kilos] = line.split(';');
    if (Number(kilos) > 1000) {
      quay.write(`${ship} ${kilos}\n`);
      written++;
    }
  }
  quay.end();
  return written;
}
