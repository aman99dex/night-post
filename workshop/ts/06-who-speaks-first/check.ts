import { need, refusal, same, settle, stop, within } from './kit.ts';
import { scenes } from './scenes.ts';
import { orders, report, weighAll } from './task.ts';

const wrong: string[] = [];
for (const [name, scene] of Object.entries(scenes)) {
  const said: string[] = [];
  // The end is planned after the scene has set its own timers, so it comes after them, also on a slow computer.
  await new Promise(done => setTimeout(() => { void scene(word => said.push(word)); setTimeout(done, 40); }, 0));
  const guess = (orders[name as keyof typeof orders] ?? '').trim().split(/[\s,]+/).filter(Boolean);
  let right = 0;
  while (right < said.length && guess[right] === said[right]) right++;
  if (right < said.length) wrong.push(`Scene ${name}: ${right ? `${said.slice(0, right).join(' ')} is right, but ${guess[right] ? `${guess[right]} is not the next one` : 'somebody still speaks after that'}` : guess[0] ? `${guess[0]} is not the first one` : 'you have not written anything yet'}.`);
  else if (guess.length > said.length) wrong.push(`Scene ${name}: after ${guess.slice(0, right).join(' ')} it is quiet. ${guess[right]} is never spoken.`);
}
if (wrong.length) stop(...wrong, '  First everything that stands there directly. Then the queue of promises, until it is empty. Then one timer.');

/** A scale whose answers come when the check wants them. */
function scale() {
  const open = new Map<string, { done: (kilos: number) => void; fail: (e: Error) => void }>(), asked: string[] = [];
  return { open, asked, weigh: (name: string) => new Promise<number>((done, fail) => { asked.push(name); open.set(name, { done, fail }); }) };
}
{
  const s = scale(), all = weighAll(['Tern', 'Gull', 'Crow'], s.weigh);
  all.catch(() => {});
  let early: unknown = 'nothing yet';
  void all.then(v => { early = v; }, () => {});
  await settle();
  same(early, 'nothing yet', 'weighAll, before any scale has answered,', '  Your function did not wait. forEach throws away what its function returns, also a promise.');
  same(s.asked, ['Tern', 'Gull', 'Crow'], 'The ships that weighAll has asked before the first answer came',
    '  With one after the other, three scales of one second take three seconds. Ask all, then wait.');
  s.open.get('Crow')!.done(7); await settle();
  s.open.get('Tern')!.done(40); await settle();
  s.open.get('Gull')!.done(12);
  same(await within(all, 1000, 'All scales have answered, but weighAll does not end.'), [40, 12, 7], "weighAll(['Tern', 'Gull', 'Crow'], weigh)",
    '  The answers came in the order Crow, Tern, Gull. The list must be in the order of the names.');
  same(await within(weighAll([], s.weigh), 1000, 'weighAll([]) never ends.'), [], 'weighAll([], weigh)');
}
{
  const s = scale(), all = weighAll(['Tern', 'Gull'], s.weigh), storm = new Error('the scale is broken');
  const alone = () => stop('One scale failed while your code was waiting for another one, and nobody listened to that promise. Node ends the whole process for that.',
    '  Start all, then wait for all together, not for one after the other.');
  process.on('unhandledRejection', alone);
  const e = refusal(all, 'One scale failed, so weighAll should fail with the same error.');
  s.open.get('Gull')!.fail(storm);
  need(await within(e, 1000, 'The second scale failed, but weighAll still waits for the first one. It should fail at once.') === storm, 'weighAll should fail with the error of the scale itself.');
  s.open.get('Tern')!.done(1); await settle();
  process.off('unhandledRejection', alone);
}
{
  const s = scale(), lines = report(['Tern', 'Gull', 'Crow'], s.weigh);
  lines.catch(() => {});
  await settle();
  same(s.asked, ['Tern', 'Gull', 'Crow'], 'The ships that report has asked before the first answer came');
  s.open.get('Gull')!.fail(new Error('the scale is broken')); await settle();
  s.open.get('Crow')!.done(0); s.open.get('Tern')!.done(40);
  const got = await within(lines.catch((e: Error) => `an error: ${e.message}`), 1000, 'All scales have answered or failed, but report does not end.');
  same(got, ['Tern: 40', 'Gull: the scale is broken', 'Crow: 0'], "report(['Tern', 'Gull', 'Crow'], weigh)", '  One broken scale must not lose the answers of the others.');
}
