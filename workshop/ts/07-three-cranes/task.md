# Three cranes

Forty ships came in at once, and the new program sent for forty cranes. Lowmere has three. The other thirty-seven requests went to the crane house, all in the same second, and the crane house stopped answering anybody.

`Promise.all(items.map(work))` starts everything at once. For five calls that is right. For five thousand it is an attack on your own database.

Write `mapLimit(items, limit, work)` in `task.ts`.

1. At most `limit` pieces of work are open at the same time. A place that gets free is taken **at once** by the next item, in the order of the list.
2. The results have the order of the items.
3. When one fails, `mapLimit` fails at once with that error, and nothing new is started any more. What is already running may run on.
4. A `limit` that is not a whole number of at least 1 is a `RangeError`.
5. An empty list gives an empty list. The items can be anything, also `0`, `null` or `undefined`. The list of the caller stays as it is.

You need no lock. Between two `await`s nobody else runs, so `next++` cannot be torn apart. In Python with `asyncio` this is the same.

## Why it matters at work
This is one of the most common live coding questions for backend and frontend alike, often under the name "promise pool" or "async map with a limit". The library is called `p-limit`. In real code it stands in front of everything with a limit: an API that allows ten calls, a database pool with twenty connections, a disk. The first answer of most people works in groups, `slice(0, 3)` and `Promise.all`, and that wastes a crane whenever one ship is slow.
