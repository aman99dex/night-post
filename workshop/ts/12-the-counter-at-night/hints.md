Separate two things. One function does the work and **throws** when something is wrong. The handler around it has one single `try` and `catch`, and turns every error into an answer. For that you need an error that knows its status: a class `Refusal extends Error` with a field `status`. Everything that is not a `Refusal` becomes a 500.
---
Order of the questions: path, method, content type, size, JSON, shape. For the path, a pattern is safer than `split` and `Number`: `/^\/crates\/(\d+)$/`. And `new URL('//', 'http://counter')` throws. You only need the part before the `?`: `req.url.split('?')[0]`.

For the size, count `piece.length` of the `Buffer`s (these are bytes) and look after every piece. Keep the pieces in a list and use `Buffer.concat(list).toString()` at the end, so no letter is cut.
---
You may leave `for await (const piece of req)` in the middle with a `throw`, and still answer. But do not call `req.destroy()`: the answer goes back over the same connection. With a 413, also send the header `connection: close`. The rest of the body is still coming, and nobody will read it.

The error of `book.add` arrives in the same `catch` only if you `await` it inside the `try`.

You have written the check of the shape before, in the exercise with the form from outside.
