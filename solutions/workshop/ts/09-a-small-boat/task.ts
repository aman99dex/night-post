import type { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/**
 * Reads lines like "Tern;1200" and writes a line "Tern 1200" for every ship with more than 1000 kilos.
 * Gives back how many lines it has written.
 */
export async function heavy(source: Readable, quay: Writable): Promise<number> {
  let written = 0;
  function choose(lines: string[]): string {
    let out = '';
    for (const line of lines) {
      const [ship, kilos] = line.split(';');
      if (Number(kilos) > 1000) {
        out += `${ship} ${kilos}\n`;
        written++;
      }
    }
    return out;
  }
  await pipeline(source, async function* (pieces: AsyncIterable<Buffer>) {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const piece of pieces) {
      const lines = (rest + decoder.decode(piece, { stream: true })).split('\n');
      rest = lines.pop() ?? '';
      const out = choose(lines);
      if (out) yield out;
    }
    const out = choose([rest]);
    if (out) yield out;
  }, quay);
  return written;
}
