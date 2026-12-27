import { EventEmitter } from 'node:events';
import { need, pause, refusal, same, within } from './kit.ts';
import { note, noteOf, receipt, serve, type Page, type Visitor } from './task.ts';

const COUNT = 50;
/** How many of these things are still in memory, after everything that nobody can reach was thrown away. */
async function left(refs: WeakRef<object>[]): Promise<number> {
  need(gc, 'This check needs node --expose-gc. Start it with check.py.');
  let n = refs.length;
  for (let i = 0; i < 10 && n; i++) {
    await pause(1);
    gc();
    n = refs.filter(r => r.deref()).length;
  }
  return n;
}

// ---- serve ----
{
  const harbour = new EventEmitter(), turnedBack = new Error('storm');
  let others = 0;
  harbour.on('storm', () => { others++; });
  const guest: Visitor = { name: 'Tove' };
  same(await within(serve(guest, harbour, async () => 'a room for Tove'), 1000, 'serve does not end.'), 'a room for Tove', 'serve');
  const listening = () => harbour.listenerCount('storm') - 1;
  need(listening() >= 0, 'After serve, a listener that belongs to somebody else is gone from the harbour. Only take away your own.');
  for (let i = 0; i < COUNT; i++) await serve(guest, harbour, async () => 'done');
  same(listening(), 0, `Listeners that ${COUNT + 1} visitors have left on the harbour after they were served`,
    '  The harbour lives as long as the process. Whatever listens to it lives as long as the harbour.');
  same(await refusal(serve(guest, harbour, async () => { throw turnedBack; }), 'The work failed, so serve should fail too.'), turnedBack, 'The error of serve, when the work fails');
  same(listening(), 0, 'Listeners that are left when the work has failed', '  Clean up on every way out, also on the one that you did not want.');

  const stopped = serve(guest, harbour, stop => new Promise((_, fail) => stop.addEventListener('abort', () => fail(stop.reason))));
  const e = refusal(stopped, 'There was a storm while the visitor was served, so serve should fail.');
  await pause(5);
  need(listening() === 1, 'While a visitor is served, serve should listen for the storm.');
  harbour.emit('storm');
  need(await within(e, 1000, 'The storm came while the visitor was served, but the work was not told. serve should abort its signal.') instanceof Error, 'After a storm, serve should fail with an Error.');
  same(listening(), 0, 'Listeners that are left after the storm');
  same(others, 1, 'How often the other listener has heard the storm');
}

// ---- receipt ----
{
  const refs: WeakRef<object>[] = [], kept: (() => string)[] = [];
  for (let i = 0; i < COUNT; i++) (() => {
    const page: Page = { owner: `Tove ${i}`, goods: 'salt', lines: ['salt 40', 'tea 7', 'salt 12'], scan: new Uint8Array(200_000) };
    refs.push(new WeakRef(page));
    kept.push(receipt(page));
  })();
  same(kept[3](), 'Tove 3: 2 x salt', "receipt(page)()");
  const n = await left(refs);
  need(n === 0, `The house keeps ${COUNT} receipts. Each is a function that gives one short line. But ${n} whole pages with their scans are still in memory, ${n * 200} KB.`,
    '  A function remembers the variables around it. All functions that are born in the same call share one such memory:',
    '  what one of them uses is kept for all of them, as long as any of them lives.');
  same(kept[49](), 'Tove 49: 2 x salt', 'The receipt, after the page is gone');
}

// ---- note ----
{
  const a: Visitor = { name: 'Tove' }, b: Visitor = { name: 'Tove' };
  note(a, 'wants tea'); note(b, 'wants quiet');
  same([noteOf(a), noteOf(b)], ['wants tea', 'wants quiet'], 'The notes of two visitors who are both called Tove', '  The note belongs to the visitor, not to the name.');
  note(a, 'wants cake');
  same(noteOf(a), 'wants cake', 'The note after a new one was written');
  same(noteOf({ name: 'Berit' }), undefined, 'The note of somebody without a note');
  const refs: WeakRef<object>[] = [];
  for (let i = 0; i < COUNT; i++) (() => {
    const guest: Visitor = { name: `Guest ${i}` };
    refs.push(new WeakRef(guest));
    note(guest, 'paid');
  })();
  const n = await left(refs);
  need(n === 0, `${COUNT} visitors came, got a note and left. Nobody knows them any more, but ${n} of them are still in memory, because of their notes.`,
    '  A Map holds its keys. Is there a map that does not?');
  same(noteOf(a), 'wants cake', 'The note of a visitor who is still there, after the memory was cleaned');
}
