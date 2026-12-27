# One function, any list

Yara has three small tools on her desk: one takes a column out of a list, one sorts slips into heaps, one writes down every call. They work with ships, crates and letters. They also work with a ship's `colour`, which no ship has, and nobody says a word.

The code in `task.ts` is right. Its **types** are the problem. `any` means "do not check", and it spreads: everything that comes out of these functions is `any` too.

What you want to say is: "it works for every type, and what comes out depends on what goes in". That is a **generic** function. `T` is a parameter for a type, and the compiler fills it in at each call:

```ts
function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}
last([3, 5]);      // number | undefined
last(['a', 'b']);  // string | undefined
```

Three more words that you need:

- `keyof T` is the names of the fields of `T`. For a ship: `'name' | 'tons' | 'sunk'`.
- `K extends keyof T` says that `K` is one of those names. `T[K]` is then the type of exactly that field.
- `readonly T[]` is a list that you promise not to change. Both kinds of lists can be given to it.

Give the three functions in `task.ts` types without `any` and without a cast (`as`).

1. `pluck(ships, 'tons')` is a `number[]`. `pluck(ships, 'colour')` does not compile.
2. `groupBy(ships, s => s.name)` is a `Map<string, Ship[]>`, and inside the arrow function `s` is a ship.
3. `logged(fn, write)` gives a function with the same parameters and the same result as `fn`.

`pluck` and `groupBy` take readonly lists too.

## Why it matters at work
Every library you use is written like this: `Promise<T>`, `Map<K, V>`, a query that knows its rows. You will read such types every day and write a few each month. The rule of thumb: a type parameter should appear at least twice, because it connects two places. When it appears once, you do not need it. The third function is the shape of every decorator, and Python calls the same idea `ParamSpec`.
