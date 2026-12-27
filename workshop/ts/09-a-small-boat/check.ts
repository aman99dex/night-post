import { Readable, Writable } from 'node:stream';
import { need, refusal, same, stop, within } from './kit.ts';
import { heavy } from './task.ts';

type Told = (error?: Error | null) => void;
/** A quay that takes its time for each piece. */
class Quay extends Writable {
  got: Buffer[] = []; most = 0; first = () => {}; failAt = Infinity;
  constructor(room = 4096) { super({ highWaterMark: room }); }
  _write(piece: Buffer, _: string, next: Told) {
    if (!this.got.length) this.first();
    this.got.push(piece);
    this.most = Math.max(this.most, this.writableLength);
    setImmediate(() => next(this.got.length >= this.failAt ? new Error('the quay is full') : null));
  }
  get text() { return Buffer.concat(this.got).toString(); }
}
const pieces = (text: string, size: number) => {
  const bytes = Buffer.from(text);
  return Readable.from(Array.from({ length: Math.ceil(bytes.length / size) }, (_, i) => bytes.subarray(i * size, (i + 1) * size)), { objectMode: false });
};
const list = 'Tern;1200\nMöwe;40\nGull;1000\nBlåhval;90000\n\nCrow;1001';
const want = 'Tern 1200\nBlåhval 90000\nCrow 1001\n';

for (const [size, why] of [
  [1000, '  Only ships with more than 1000 kilos. The last line has no line end, and it counts too. Empty lines are nothing.'],
  [7, '  This time the list came in pieces of 7 bytes. A piece ends anywhere, also in the middle of a line.'],
  [1, '  This time the list came byte by byte. The letter å has two bytes. Half a letter cannot be turned into text.'],
] as const) {
  const quay = new Quay(), n = await within(heavy(pieces(list, size), quay), 4000, `heavy does not end for a list in pieces of ${size} bytes.`);
  same(quay.text, want, 'What stands on the quay', why);
  same(n, 3, 'The number that heavy gives back', '  It should be the number of lines that were written.');
  need(quay.writableFinished, 'heavy has given its number, but the last lines are still on their way. Wait until the quay has everything.');
}
same(await within(heavy(pieces('', 1), new Quay()), 2000, 'heavy does not end for an empty list.'), 0, 'heavy with an empty list');

// The long list: 1500 pieces of about 1 KB, and nearly all of it goes on to a slow quay with 4 KB of room.
{
  const page = 'Tern;1200\n'.repeat(100), pages = 1500;
  let given = 0, atFirst = 0;
  const source = new Readable({ highWaterMark: 4096, read() { this.push(given++ < pages ? page : null); } });
  const quay = new Quay();
  quay.first = () => { atFirst = given; };
  const n = await within(heavy(source, quay), 9000, 'heavy does not end for the long list.');
  same(n, pages * 100, 'The number of lines of the long list');
  need(atFirst < pages / 4, `The list has ${pages} pages. Before the first line was written, ${atFirst} of them were already in memory.`,
    '  This list would fit. The real one does not. Write while you read.');
  need(quay.most < 200_000, `The quay has room for 4 KB, but up to ${Math.round(quay.most / 1000)} KB were waiting in front of it, in memory.`,
    '  write() gives back false when there is no room. Nobody listened. This is called backpressure, and pipeline takes care of it.');
}

// Both sides can fail in the middle.
{
  const page = 'Tern;1200\n'.repeat(100);
  let given = 0;
  const source = new Readable({ highWaterMark: 4096, read() { if (given++ < 5000) this.push(page); else this.push(null); } });
  const quay = new Quay();
  quay.failAt = 3;
  const e = await within(refusal(heavy(source, quay), 'The quay failed in the middle, so heavy should fail too.'), 4000, 'The quay failed in the middle, and heavy waits forever.');
  need(e instanceof Error && e.message === 'the quay is full', `The quay failed with "the quay is full", but heavy fails with: ${e}`);
  need(source.destroyed, 'The quay failed, but the source is still open. A file would stay open until the process has no more file handles. pipeline closes both sides.');
}
{
  let given = 0;
  const source = new Readable({ read() { if (given++ < 3) this.push('Tern;1200\n'); else this.destroy(new Error('the ink ran out')); } });
  const quay = new Quay();
  const e = await within(refusal(heavy(source, quay), 'The source failed in the middle, so heavy should fail too.'), 4000, 'The source failed in the middle, and heavy waits forever.');
  need(e instanceof Error && e.message === 'the ink ran out', `The source failed with "the ink ran out", but heavy fails with: ${e}`);
  if (!quay.destroyed) stop('The source failed, but the quay is still open and waits for more. pipeline closes both sides.');
}
