# Who speaks first

There is one clerk at the harbour scales, and only one. He finishes a sentence before he listens to the next person. When he has to wait for a scale, he writes a note, "go on here later", and turns to somebody else. The people of Lowmere say he does three things at once. He has never done two.

That is Node: one thread, and lists of notes. The order is always this:

1. The code that is running goes on to its end. Nobody can interrupt it.
2. Then the `process.nextTick` notes, all of them.
3. Then the **microtasks**, all of them, also those that are added on the way: `.then`, `queueMicrotask`, and whatever stands behind an `await`. Did that bring new `nextTick` notes? Then 2 and 3 again.
4. Then one timer or one answer from outside. After it, back to 2.

An `async` function runs like any other, at once, **until its first `await`**. In Python, `walk()` only makes a coroutine and does nothing. In JavaScript it walks.

**First, by reading.** `scenes.ts` has six scenes. Write into `orders` in which order each one speaks, for example `'1 3 2'`. In the last scene not every number is spoken.

**Then, repair two functions** in `task.ts`.

1. `weighAll` asks for all ships at the same time and returns the kilos in the order of the names. When one fails, it fails at once with that error.
2. `report` gives one line for each ship, and a broken scale only spoils its own line: `Gull: the scale is broken`.

## Why it matters at work
"In which order does this print?" is the classic interview question for Node, and scene c is what really matters behind it: between two lines with `await`, everybody else had a turn, so what you read before may be old now. Scene d is an outage: one long calculation, and a thousand people wait. And a promise that nobody waits for is a mistake that no test shows, until it fails at night and takes the process with it.

(A small print: at the top of a module file the microtasks come before `nextTick`, because the file itself runs as one. That is why the scenes start from a timer.)
