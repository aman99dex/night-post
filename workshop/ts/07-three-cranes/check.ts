import { need, refusal, same, settle, stop, within } from './kit.ts';
import { mapLimit } from './task.ts';

/** Work that ends when the check says so. */
function pier() {
  const open: Record<number, { done: (value: string) => void; fail: (e: unknown) => void }> = {}, begun: number[] = [];
  const work = (item: string, i: number) => new Promise<string>((done, fail) => { begun.push(i); open[i] = { done: () => done(item + '!'), fail }; });
  return { open, begun, work };
}
const ships = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
{
  const p = pier(), before = [...ships], all = mapLimit(ships, 3, p.work);
  all.catch(() => {});
  await settle();
  need(p.begun.length <= 3, `7 ships and 3 cranes, but ${p.begun.length} ships were begun at the same time.`);
  same(p.begun, [0, 1, 2], 'The ships that are begun at first, with 7 ships and 3 cranes,', '  work gets the item and its index.');
  p.open[1].done(''); await settle();
  same(p.begun, [0, 1, 2, 3], 'Ship 1 is finished, 0 and 2 are not. The ships that were begun',
    '  A free crane takes the next ship at once. If you work in groups of three, two cranes stand still until the slowest one is ready.');
  p.open[3].done(''); await settle(); p.open[2].done(''); await settle();
  same(p.begun, [0, 1, 2, 3, 4, 5], 'Ships 1, 3 and 2 are finished. The ships that were begun');
  for (const i of [5, 4]) { p.open[i].done(''); await settle(); }
  same(p.begun.length, 7, 'Only 0 is still open. The number of ships that were begun');
  p.open[6].done(''); p.open[0].done('');
  same(await within(all, 1000, 'All ships are finished, but mapLimit does not end.'), ['a!', 'b!', 'c!', 'd!', 'e!', 'f!', 'g!'], 'mapLimit(ships, 3, work)',
    '  The ships were finished in another order. The results must have the order of the list.');
  same(ships, before, 'The list of the caller after mapLimit', '  The list is not yours. Take a position in it, do not take things out of it.');
}
{
  const p = pier(), storm = new Error('the rope broke');
  const e = refusal(mapLimit(ships, 2, p.work), 'One ship failed, so mapLimit should fail with the same error.');
  await settle(); p.open[1].fail(storm);
  same(await within(e, 1000, 'Ship 1 failed, but mapLimit still waits for ship 0. It should fail at once.'), storm, 'The error of mapLimit after ship 1 has failed');
  p.open[0].done(''); await settle();
  same(p.begun, [0, 1], 'Ship 1 failed, and later ship 0 was finished. The ships that were begun',
    '  mapLimit has already told the caller that it failed. The crane that was still working must not take the next ship.');
}
same(await within(mapLimit([0, null, '', undefined, 5], 2, async x => x), 1000, 'mapLimit([0, null, "", undefined, 5], 2, ...) never ends.'),
  [0, null, '', undefined, 5], 'mapLimit([0, null, "", undefined, 5], 2, async x => x)', '  0, null and the empty text are items like all others. "No item" is not the same as "the list is at its end".');
same(await within(mapLimit([], 3, async x => x), 1000, 'mapLimit([], 3, work) never ends.'), [], 'mapLimit([], 3, work)');
same(await within(mapLimit(['a'], 50, async x => x), 1000, 'With one ship and 50 cranes it never ends.'), ['a'], "mapLimit(['a'], 50, work)");
for (const limit of [0, -1, 1.5, NaN]) {
  const say = `mapLimit(ships, ${limit}, work) should fail with a RangeError. Otherwise it would do nothing, or wait forever, and say nothing.`;
  let e: unknown;
  try { e = await within(refusal(mapLimit(ships, limit, async x => x), say), 1000, say); } catch (thrown) { e = thrown; }
  if (!(e instanceof RangeError)) stop(say, `  It failed with ${e}`);
}
const many = Array.from({ length: 20_000 }, (_, i) => i);
let running = 0, most = 0;
const doubled = await within(mapLimit(many, 10, async n => { most = Math.max(most, ++running); await null; running--; return n * 2; }), 5000, '20,000 quick ships take more than 5 seconds.');
need(most === 10, `With 20,000 ships and 10 cranes, at most ${most} were busy at the same time. It should be 10.`);
same(doubled.length === 20_000 && doubled.every((n, i) => n === i * 2), true, 'All 20,000 results are right');
