import { getEventListeners } from 'node:events';
import { need, pause, refusal, same, settle, within } from './kit.ts';
import { fastest, sleep, withLimit } from './task.ts';

const timers = () => process.getActiveResourcesInfo().filter(x => x === 'Timeout').length;
const ears = (s: AbortSignal) => getEventListeners(s, 'abort').length;
const turnedBack = new Error('the captain turned back');

// ---- sleep ----
{
  const begin = performance.now();
  await within(sleep(40), 2000, 'sleep(40) does not end.');
  const took = performance.now() - begin;
  need(took >= 38, `sleep(40) was over after ${took.toFixed()} ms.`);

  const c = new AbortController(), before = timers(), e = refusal(sleep(5000, c.signal), 'The signal was aborted during sleep(5000, signal), so it should be rejected.');
  await settle();
  c.abort(turnedBack);
  same(await within(e, 1000, 'sleep(5000, signal) sleeps on, although the signal was aborted. It should be rejected at that moment.'), turnedBack, 'The error of an aborted sleep',
    '  Reject with signal.reason. Then the caller learns why.');
  same(timers(), before, 'Open timers after an aborted sleep', '  sleep has said goodbye, but its timer still runs for five seconds and keeps the process awake. clearTimeout ends it.');

  const late = await within(refusal(sleep(5000, AbortSignal.abort(turnedBack)), 'The signal was already aborted before sleep began, so it should be rejected.'), 1000,
    'The signal was already aborted when sleep began, and sleep did not notice.', '  The event "abort" happens once. Who begins to listen afterwards never hears it. So look at signal.aborted first.');
  same(late, turnedBack, 'The error of a sleep that got an aborted signal');
  same(timers(), before, 'Open timers after a sleep that got an aborted signal');

  const day = new AbortController();
  for (let i = 0; i < 5; i++) await sleep(1, day.signal);
  same(ears(day.signal), 0, 'Listeners on the signal after five sleeps that ended normally',
    '  The signal can live for days. Every sleep leaves a listener on it, and with it everything that the listener remembers.');
}

// ---- withLimit ----
{
  same(await within(withLimit(async () => 'tea', 500), 2000, 'withLimit does not end, although the work is done.'), 'tea', "withLimit(async () => 'tea', 500)");
  same(await refusal(withLimit(async () => { throw turnedBack; }, 500)), turnedBack, 'The error of withLimit, when the work itself fails');

  let given: AbortSignal | undefined;
  const slow = (signal: AbortSignal) => { given = signal; return new Promise<string>(() => {}); }; // never ends, and never looks at its signal
  const e = await within(refusal(withLimit(slow, 30)), 1000,
    'withLimit(work, 30): this work never ends and does not look at its signal. withLimit should give up after 30 ms all the same.');
  need(given instanceof AbortSignal, 'withLimit should give a signal to the work: work(signal).');
  need(e instanceof Error && e.name === 'TimeoutError', `After the time is over, the name of the error should be TimeoutError, like that of AbortSignal.timeout. It was ${e instanceof Error ? e.name : e}.`);
  need(given.aborted, 'The time is over, but the signal that the work got is not aborted. The work goes on for nobody.');

  const c = new AbortController(), work = refusal(withLimit(slow, 5000, c.signal));
  await settle(); c.abort(turnedBack);
  same(await within(work, 1000, 'withLimit(work, 5000, outer): the outer signal was aborted, but withLimit still waits.'), turnedBack, 'The error of withLimit, when the outer signal is aborted');
  need(given.aborted, 'The outer signal was aborted, but the signal that the work got was not.');
  same(ears(c.signal), 0, 'Listeners on the outer signal afterwards');

  let begun = false;
  same(await within(refusal(withLimit(async () => { begun = true; }, 5000, AbortSignal.abort(turnedBack)), 'The outer signal was already aborted, so withLimit should be rejected.'), 1000,
    'The outer signal was already aborted, but withLimit still waits.'), turnedBack, 'The error of withLimit with an outer signal that is already aborted');
  need(!begun, 'The outer signal was already aborted, but the work was begun all the same.');
}

// ---- fastest ----
{
  const signals: Record<string, AbortSignal> = {}, open: Record<string, { done: (v: string) => void; fail: (e: Error) => void }> = {};
  const ask = (name: string, signal: AbortSignal) => new Promise<string>((done, fail) => { signals[name] = signal; open[name] = { done, fail }; });
  const first = fastest(['north', 'south', 'west'], ask);
  first.catch(() => {});
  await settle();
  same(Object.keys(open), ['north', 'south', 'west'], 'The offices that were asked before the first answer');
  same(Object.values(signals).some(s => s.aborted), false, 'Was one of them cancelled before anybody has answered',
    '  A finally runs when the function is left. "return promise" leaves it now, "return await promise" leaves it when the promise is settled.');
  open.north.fail(new Error('the line is dead')); await settle();
  open.west.done('west: 12 pence');
  same(await within(first.catch(e => `an error: ${e.message}`), 1000, 'One office failed, another one answered, but fastest still waits.'), 'west: 12 pence', 'fastest, when north fails and west answers,',
    '  A failure is not an answer, as long as somebody else is still thinking.');
  need(signals.south.aborted, 'west has answered. south was not told, and still looks for the price. Abort its signal.');

  const all = refusal(fastest(['north', 'south'], async name => { throw new Error(name); }), 'All offices failed, so fastest should fail too.');
  const e = await within(all, 1000, 'All offices failed, but fastest still waits.');
  need(e instanceof AggregateError && e.errors.length === 2, 'When all fail, fastest should fail with an AggregateError that holds all the errors. Promise.any does that.');
}
await pause(20); // a promise that fails late would show up here
