# What the wire forgets

A ship left Lowmere with a real date in its papers. In the next harbour the same field held a text, and `came.getFullYear()` ended the program there. The type had promised a `Date` on both sides. Between them was JSON, and JSON has no dates.

You could write a second type for the other side by hand, and forget to change it next month. Or you let the compiler **compute** it from the first.

| Tool | Example | Meaning |
|---|---|---|
| mapped type | `{ [K in keyof T]: boolean }` | the same names, another type for each. `?:` instead of `:` makes them optional |
| leave names out | `{ [K in keyof T as K extends 'id' ? never : K]: T[K] }` | a name that becomes `never` disappears |
| conditional type | `T extends string ? 'text' : 'other'` | an `if` for types |
| `infer` | `T extends (infer Item)[] ? Item : never` | finds a part and gives it a name |
| texts as types | ``P extends `${infer A}/${infer B}` ? A : P`` | cuts a text at the first `/` |

Types may call themselves. A conditional type goes through a union part by part, so `Date | null` is asked twice, once for each.

Only change the first three types in `task.ts`.

1. `Draft<T>`: every field of `T` may be missing, but `id` must be there.
2. `Wire<T>`: what arrives after JSON. A `Date` becomes a `string`, at every depth, in objects and in lists. A field that holds a function is left out. Everything else stays.
3. `Params<Path>`: one field for each `:name` in a path, all of type `string`.

(The real JSON forgets more: a `Map` becomes `{}`, `NaN` becomes `null`. Leave that aside.)

## Why it matters at work
This is how the good libraries know so much: the router that knows the names in your path, the database client that knows your columns, the API client that knows a date arrives as a text. `Partial`, `Pick`, `Omit`, `ReturnType` and `Awaited` are such types too, each only a line or two long. Read them in your editor. Write your own only when a type would otherwise be kept twice, because clever types are hard to read for the next person.
