# The counting house

This is a machine coding job, as in an interview. Plan an hour. Build it in small steps, the check tells you the next one.

The counting house keeps letters. Joss Merrin's couriers bring them over a bad line: sometimes the line breaks **after** the letter was stored, but before the courier hears "got it". A careful courier then sends the letter again. Yesterday Nell Harrow got the same letter four times.

Open `task.py`. Use only the standard library. Both halves talk JSON over HTTP.

## The server

`make_server(port=0)` returns an `http.server.ThreadingHTTPServer` on `127.0.0.1`. It is not started yet. Its letters live in memory and belong to this one server. Many requests come at once.

| Request | Answer |
|---|---|
| `POST /letters` with `{"to": "Nell", "text": "Hello"}` | 201 and `{"id": 1, "to": "Nell", "text": "Hello"}`. Ids count up from 1 |
| the same with a header `Idempotency-Key` that was used before | the same status and letter as the first time. Nothing new is stored |
| `GET /letters/1` | 200 and the letter, or 404 |
| `GET /letters?to=Nell` | 200 and `{"letters": [...]}`, in the order of the ids. Without `to`: all letters |

Every error is answered with `{"error": "..."}`, and the server lives on:

- 400: the body is not a JSON object, or `to` or `text` is not a text, or `to` is empty
- 413: `Content-Length` is above 10,000. Answer without reading the body
- 404: any other path

## The client

`Client(base, tries=4, timeout=2.0, sleep=time.sleep)`, with a `base` such as `http://127.0.0.1:8080`. Wait only by calling `sleep`, so a test can hand in its own.

- `send(to, text)` stores a letter and returns it as a dict. `get(id)` returns a letter, or `None` for a 404.
- **Try again** when the line breaks, when no answer comes within `timeout`, and for the status 429 and 500 to 599. Never more than `tries` requests. After the last one, raise `Unreachable`.
- **Do not try again** for other errors. Raise `Refused`, with the number in `.status`.
- Before the second try wait about 0.2 seconds, then 0.4, then 0.8 and so on: multiply each by a random number from 0.5 to 1. If the answer has a header `Retry-After` with seconds, wait at least so long.
- All tries of one `send` carry the same `Idempotency-Key`. Every new `send` has a new one.

## Why it matters at work
A timeout does not say whether the work was done. So a client that never tries again loses letters, and a client that tries again blindly doubles them. The key makes trying again safe, and payment APIs work like this. The growing, random waits keep a thousand clients from knocking on a weak server at the same moment. `http.server` is for learning and tools, not for the open internet: at work a framework and a real server stand there, with the same ideas inside.
