`Draft` can be put together from what TypeScript has already: `Partial<T>` makes every field optional, `Pick<T, 'id'>` takes one field, and `A & B` is both together.

For `Wire`, write down the questions in the right order: is it a Date? Is it a list? Is it another object? Otherwise it stays.
---
`Wire` calls itself for the parts: `T extends (infer Item)[] ? Wire<Item>[] : ...`, and for an object `{ [K in keyof T]: Wire<T[K]> }`. A `Date` is an object too, so its question must come before. To leave out the functions, use the `as ... never : K` from the table and ask about `T[K]`. The type for "any function" is `(...args: never[]) => unknown`.
---
For `Params`, first collect the names as a union:

```ts
type Names<P> = P extends `${string}:${infer Rest}` ? ... : never
```

`Rest` is everything behind the first colon. Then ask a second question: does it fit the pattern with a slash, ``Rest extends `${infer Name}/${infer More}` ``? If yes, the answer is `Name | Names<More>`. If no, `Rest` is the last name. A mapped type can walk over a union: `{ [K in Names<Path>]: string }`.
