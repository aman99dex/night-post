# Berth zero

The harbour of Lowmere counts its berths from 0. Berth 0 is the oldest one, and the *Gull* has been lying there for nine years. On the board stands: "Gull: outside". Every morning somebody rows out to look for her.

A type like `number | null | undefined` is a **union**: one of these, and the compiler does not know which. Before you may use the value as a number, you have to ask. The compiler follows your questions and makes the type smaller in each branch. That is called **narrowing**.

| Question | What it finds |
|---|---|
| `typeof x === 'string'` | a text. Also for `'number'`, `'boolean'`, `'undefined'`, `'function'`, `'object'` |
| `x === null`, `x === undefined` | exactly this one |
| `x == null` | null or undefined. The only good use of `==` |
| `Array.isArray(x)` | a list. `typeof` says only `'object'` |
| `'crates' in x` | an object that has this name. For objects only, it fails on a text and on null |

Repair the three functions in `task.ts`.

1. `sign` gives `Tern: berth 4`, or `Tern: outside` for `null`, or `Tern: ask again` for `undefined`.
2. `cargo` gives `salt` for a text, `salt, rope` for a list, `40 x tea` for `{ crates: 40, of: 'tea' }`. When there is nothing (`null`, an empty text, an empty list, 0 crates) it gives `nothing`.
3. `waits` gives the minutes of the captain, and 15 when there is no answer.

Do it without `any`, without a cast (`as`) and without `!` behind a value. Those three do not answer the compiler, they only tell it to be quiet.

What counts as false in an `if`: `false`, `0`, `''`, `null`, `undefined`, `NaN` and `0n`. Everything else is true, also `[]` and `{}`.

## Why it matters at work
`if (value)` where somebody meant "if there is a value" is one of the most common bugs in JavaScript. A discount of 0, page 0, an empty comment, midnight as 0 hours: they all disappear. The same goes for `||` as a default. That is why the language got `??`, which only looks at null and undefined.
