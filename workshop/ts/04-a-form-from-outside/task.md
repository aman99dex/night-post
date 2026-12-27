# A form from outside

Ships send their manifest ahead, as JSON. Last week one arrived with `"kilos": "40"`. The program added it to 12 and announced 1,240 kilos, or perhaps 4,012, nobody is sure. The type said `kilos: number`. The type had never seen the ship.

`JSON.parse` returns `any`. So the line `const manifest: Manifest = JSON.parse(text)` compiles, and it checks **nothing**. It is a wish.

The honest type for something from outside is `unknown`. Everything fits into it, and you can do nothing with it until you have asked what it is:

```ts
const data: unknown = JSON.parse(text);
if (typeof data === 'object' && data !== null && 'ship' in data) {
  data.ship; // it is there, and its type is unknown again
}
```

A function can also do the asking for you. When it returns true, the compiler believes what stands behind `is`: `function isText(v: unknown): v is string { ... }`

Write `readManifest`. It never throws. Either all is well, and the result is `{ ok: true, manifest }`, or it is `{ ok: false, problems }` with **every** problem. Each problem begins with its place and a colon, the words behind it are yours:

| Place | When |
|---|---|
| `text:` | it is not JSON |
| `manifest:` | the whole thing is not an object (a list is none, null is none) |
| `ship:` | not a text, or empty |
| `crates:` | not a list. An empty list is fine |
| `crates[2]:` | this one is not an object |
| `crates[2].label:` | not a text, or empty |
| `crates[2].kilos:` | not a number, or not more than 0, or not finite |
| `sealed:` | it is there, but it is not true or false |

Convert nothing: `"40"` is a problem. Fields that are not in `Manifest` are no problem, but they must not be in the result. No `any`, no cast (`as`), no `!` behind a value.

## Why it matters at work
Every request, every file, every row and every environment variable comes from outside. Check it once, at the door, and the rest of the program can believe its types. In a real project a library does this, usually zod (Pydantic is the same idea in Python). Now you know what it does: it turns `unknown` into a type, reports all problems with their places, and drops the fields that nobody asked for. That last point is security too, because an extra `"admin": true` should never reach the database.
