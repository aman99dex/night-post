# Bells with names

In the bell tower of Lowmere, every message has its own bell. Last spring somebody listened to the bell `arived`. It was never rung. In the same week the bell for the storm rang, the first listener dropped his hat and shouted, and the three behind him never heard about the storm.

`Bells` in `task.ts` is the way in which parts of a program talk without knowing each other. It uses `any`, so the compiler cannot help, and it has four faults when it runs.

**The types.** `new Bells<Harbour>()` gets a list of all bells with their values:

```ts
interface Harbour {
  arrived: [ship: string, berth: number];
  storm: [];
}
```

So `Events[K]` is the list of values of the bell `K`, and `(...values: Events[K]) => void` is its listener. `on`, `once` and `ring` must accept only names that exist, with the right values.

**The behaviour.**

1. `on` and `once` give back a function that takes away exactly this one listener. Calling it again does nothing. The same function may be added twice, and then it is called twice.
2. `once` calls its listener one time only, also when that listener, or one before it, rings the same bell again.
3. Everybody who was there when the bell began hears it, exactly once, in the order they came. Who comes while it rings hears the next one.
4. When a listener throws, all others still hear the bell. Afterwards `ring` throws an `AggregateError` with all the errors: `new AggregateError(errors, 'text')`.
5. `ring` gives back how many listeners it called. Any name works, also `toString`.

One thing that is new for you: `private name` in the head of a constructor needs a compiler that writes code, so it does not work here. `#name` is private for real, also when the program runs.

## Why it matters at work
"Write an event emitter" is a favourite in interviews, because ten lines are easy and the questions afterwards are not: what if somebody leaves while it rings, what if one throws, what if the same function comes twice? The emitter of Node stops at the first listener that throws. And the types are the pattern behind every typed event system: one map from names to values, and everything else is computed from it.
