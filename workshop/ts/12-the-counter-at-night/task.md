# The counter at night

During the day Lotte Finch stands at the front counter herself. At night a small program does it. It is friendly to everybody who asks correctly. On Thursday a boy sent it half a sentence, and the whole counter went dark, for him and for the forty people behind him.

`createCounter(book)` in `task.ts` gives a server made with `node:http`, without any framework. `book.ts` is the book behind it. Make the counter answer everybody, and never fall over.

| Request | Answer |
|---|---|
| `POST /crates` with a crate as JSON | 201, the header `location: /crates/7`, the body `{"id":7,"label":"salt","kilos":40}` |
| `GET /crates/7` | 200 and the same body |

And when something is wrong, with a body like `{"error":"what is wrong"}` in every case:

| Status | When |
|---|---|
| 400 | the body is not JSON |
| 404 | there is no such crate, or no such path |
| 405 | the path exists, but not for this method. The header `allow` says which one does |
| 413 | the body has more than 65,536 bytes. Answer as soon as you know, and do not wait for the rest |
| 415 | the `content-type` is not `application/json` (`; charset=utf-8` may follow) |
| 422 | it is JSON, but not a crate: `label` is a text that is not empty, `kilos` is a number above 0 |
| 500 | the book has failed. The visitor learns nothing about the inside |

Every answer has the content type `application/json`. Extra fields of the visitor do not get into the book or into the answer.

Good to know: `req` is a stream, `for await (const piece of req)` gives `Buffer`s. `req.url` is only the path with the query, and it is what the visitor wrote, so it can be `//`.

## Why it matters at work
Express, Fastify and Nest do these things for you, or you believe that they do. Every row of the second table is a real outage or a real leak: the limit for the body is there because somebody sent two gigabytes, and the short 500 is there because an error message once showed a password. In Python, a view that throws gives a 500, and the server goes on. In Node, an `async` handler that throws outside of a framework ends the process, for all visitors. In an interview "write a small HTTP API" is mostly about this second table.
