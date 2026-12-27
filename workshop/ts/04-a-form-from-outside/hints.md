Begin at the outside and go in. First `try { data = JSON.parse(text) } catch { return ... }`, with `let data: unknown` above it. Then: is it an object, is it not null, is it not a list? You need the same question again for each crate, so give it a name.
---
`function isRecord(v: unknown): v is Record<string, unknown>` lets you write `data.ship` afterwards, and its type is `unknown`. A field that is missing is `undefined`, so you do not have to ask for that separately.

Collect the problems in a list and go on after each one. At the end, look if the list is empty.
---
The compiler does not remember what you have checked three lines above in another branch. So build the clean parts while you check: `const crates: Manifest['crates'] = []`, and `push({ label, kilos })` only when both were right. `Number.isFinite(x)` says no to Infinity and NaN, but it does not make the type smaller, so ask `typeof` as well.
