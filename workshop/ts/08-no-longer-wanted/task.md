# No longer wanted

A captain asked for a pilot, waited, and sailed home. The pilot is still out there in the fog, looking for him. The office has also sent two more, in case the first one gets lost. They have not been told either.

A promise cannot be stopped from outside. What JavaScript has is a flag that everybody can look at:

```ts
const controller = new AbortController();
work(controller.signal);
controller.abort(new Error('the captain turned back'));
```

The one who **decides** holds the controller. The one who **works** gets only the signal. It has `signal.aborted`, `signal.reason`, the event `'abort'` that comes at most once, and `signal.throwIfAborted()`. Good to know: `AbortSignal.timeout(ms)` aborts by itself with an error called `TimeoutError`, and `AbortSignal.any([a, b])` is aborted as soon as one of them is.

Repair three functions in `task.ts`.

1. `sleep(ms, signal)` waits. When the signal is aborted, it is rejected at once with `signal.reason`, also when that happened before it began. Afterwards nothing is left behind: no timer, and no listener on the signal, whichever way it ended.
2. `withLimit(work, ms, outer)` gives the work a signal that is aborted when the time is over or when `outer` is. The work may ignore it, and `withLimit` gives up at that moment all the same. When the time was over, it fails with an error called `TimeoutError`, and otherwise with `outer.reason`. When `outer` is already aborted, the work does not begin.
3. `fastest(offices, ask)` asks everybody at once. The first **good** answer wins, and then the others are told to stop. When all fail, it fails with an `AggregateError`.

## Why it matters at work
Somebody closes the browser, and your server goes on for thirty seconds with a query that nobody will read. Under load, that is how a slow minute becomes an outage. `fetch`, the file functions, `setTimeout` from `node:timers/promises` and most database clients take a `signal`. Go calls the same idea `context`, Python cancels a task. And sending a second request when the first one is slow, and taking the quicker answer, is called hedging. It cuts the slowest one percent, but only if you cancel the loser.
