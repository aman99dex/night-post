# Free, but taken

The board says that berth 3 is free, that the *Tern* lies there, and that it is closed because the crane fell in. All three stand on the same line. The harbour master shrugs: the form has a field for each of them, and nobody said that only one may be filled in.

`Berth` in `task.ts` is that form. Nearly every field may be there or not, so it allows sentences that make no sense.

A **union with a tag** allows only the sentences that make sense. Each kind is a type of its own, and one field, the tag, has a fixed text as its type:

```ts
type Weather =
  | { sky: 'clear' }
  | { sky: 'rain'; millimetres: number };
```

After `if (weather.sky === 'rain')` the compiler knows that `millimetres` is there. In the other branch you may not even mention it.

1. Write `Berth` as a union with the tag `state`: a berth is `free`, or `taken` with a `ship` (text) and `since` (number), or `closed` with a `reason` (text).
2. `board` gives the line for each of the three.
3. `entry` writes a line for each `Slip` in `slips.ts`. One kind is forgotten, and nobody noticed. Write it so that **the compiler** complains when somebody adds a fourth kind to `slips.ts`. The check tries exactly that.

No `any`, no cast (`as`) and no `!` behind a value.

## Why it matters at work
"Make wrong states impossible to write down" is the best advice about types there is. A request that is loading, done or failed is a union, and so is a payment or an event in a queue. With a pile of optional fields, everybody who reads the object has to guess. And the second half saves you at the next change: add a kind, and the compiler gives you a list of all places that must learn it.
