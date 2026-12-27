# No box may be fetched during the storm

Before the exchange opens, everything is quiet, and a clerk may walk to the store and fetch boxes. When it is open, nobody walks. A walk usually takes a moment. Once in a thousand times the store is being tidied up, and the clerk stands there while the prices run away.

The store is `new`. `Pool` in `task.cpp` calls it for every single order. Make it work without.

A `Pool<T, N>` has room for `N` things of type `T`. After the pool is built, neither `make` nor `give_back` may ask for memory. The check replaces `operator new` and counts every call.

1. `make(args...)` builds a `T` in a free place and returns a pointer to it. When all `N` places are taken, it returns `nullptr`.
2. `give_back(thing)` destroys the thing. Its place is free again.
3. The place that became free last is given out first. The processor probably still has it in its fast memory.
4. Every place fits the alignment of `T`, also when `T` wants 64.
5. When the constructor of `T` throws, let the exception out, and the place stays free.

Everybody gives back what they took before the pool goes away. You do not need to check that.

A free place has no thing in it, so it has room for something else. That is enough to find the next free place without a second list.

## Why it matters at work
"No allocation on the hot path" is a house rule in low latency code. `new` is often fast, about 20 nanoseconds, but it can take a lock, ask the system for a page or walk through long lists, and nobody can tell you when. So everything is allocated before the market opens, and tests count `operator new` in just this way. Drawing a free list inside of the free blocks is a common question in interviews.
