Types first. Each method needs its own type parameter for the name: `on<K extends keyof Events>(name: K, listener: (...values: Events[K]) => void)`. TypeScript will then say that `Events[K]` is not a list. `Events` needs a condition, see the last hint.
---
For the behaviour: a list that you never change has none of these problems. To add, make a new list, `[...old, one]`. To take away, make a new list with `filter`. A loop that is still running over the old list does not notice anything.

To tell two entries with the same function apart, wrap each one in a new arrow function, and look for the wrapper.

But an old list still holds a `once` listener that has left already. What could the wrapper of `once` remember?
---
The condition for `Events`: `Record<string, unknown[]>` refuses interfaces. This one says the same about the names that are really there: `class Bells<Events extends { [K in keyof Events]: unknown[] }>`.

And the store can have the same shape, `{ [K in keyof Events]?: ((...values: Events[K]) => void)[] }`, beginning as `Object.create(null)`. Then you need no cast at all. For the errors: a `try` inside the loop, a list, and one `throw` behind the loop.
