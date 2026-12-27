# Crows in the fog

Forty towns, one question: "Are you still there?" The crows go one after the other, and Isolde Fenn asks how many hours forty flights take. Some crows get lost in the fog and never come back.

Open `task.py` and rewrite `collect(towns, ask, at_once=5, patience=3.0)` with `asyncio`. `await ask(town)` sends one crow and gives its answer. `collect` returns a dict with one entry per town.

1. Crows fly at the same time, but never more than `at_once` of them.
2. A crow that is away longer than `patience` seconds is called back (cancelled), and its town gets `None`. The patience starts when **this** crow leaves, not while it still waits for its turn.
3. `ask` raises `ConnectionError`: that town gets `None`, the others go on.
4. `ask` raises anything else: that is a mistake in the program. The whole round stops. All crows still in the air are cancelled, and only when they are back does `collect` raise. The error may be inside an `ExceptionGroup`.
5. Somebody cancels `collect` itself: the same, no crow stays in the air, and `CancelledError` goes on to the caller.

`time.sleep` stops every crow at once. Here only `await` may wait.

The check has its own clock. Hours pass in a blink there, so it can say exactly how long your round took.

## Why it matters at work
One request that asks forty other services is daily work. Without a limit you flood them, without a timeout one lost answer holds the user forever, and a task that nobody stops keeps running and writing after the user has gone. `asyncio.TaskGroup` keeps the promise that nothing is still running when the block ends. `asyncio.gather` does not: when one fails, the others fly on.
