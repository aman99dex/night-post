# A small boat

The list of all cargo of nine years lies on the far side of the harbour. The clerk loaded it into one boat, all of it, and the boat went down at the pier. He is all right. He says that the list was the problem.

A **stream** is a boat that goes many times. A `Readable` gives pieces (`Buffer`, a row of bytes), a `Writable` takes pieces. Each has a small room for waiting pieces. When the room of the writer is full, the reader must stop for a while. That is **backpressure**: `quay.write(...)` returns `false`, and later the event `'drain'` says "go on". If nobody listens to that, everything piles up in memory, and nothing complains.

`pipeline` from `node:stream/promises` joins the parts, waits when it has to, and when one part fails it closes all the others. In the middle you can use an async generator, which you know from Python:

```ts
await pipeline(source, async function* (pieces: AsyncIterable<Buffer>) {
  for await (const piece of pieces) yield 'something';
}, quay);
```

Rewrite `heavy` in `task.ts`. The result is the same as before, but:

1. It writes while it reads, and it never has more in memory than a few pieces.
2. A piece ends anywhere: in the middle of a line, or in the middle of a letter like `ö`, which has two bytes. `new TextDecoder()` with `decode(piece, { stream: true })` keeps half a letter for the next time.
3. It returns when the quay has taken everything. When one side fails, it fails with that error, and the other side is closed.

Lines without kilos are left out, and the last line may come without a line end.

## Why it matters at work
An export with a hundred rows works on every machine. With ten million rows, `await response.text()` or `rows.push(...)` takes a gigabyte, and the container is killed in the middle of the night. The same three mistakes wait for you in every language: cutting lines at the edge of a piece, cutting letters, and writing faster than the other side can take. In an interview, the sentence "and how do you handle backpressure?" is where good answers begin.
