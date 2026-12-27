# One front door

Until now, every caller of the night post had to know three doors with three numbers. Joss Merrin put nginx in front: one address, one certificate, and nginx carries each request to the right program. Since then the letters answer "not found", photos are refused, and in the log all callers have the same address: `127.0.0.1`.

Behind the door there are two programs:

- the **site** on `127.0.0.1:3000`. It gets everything that nobody else wants, for example `/`, and also `/apiary` (Joss keeps bees).
- the **api** on `127.0.0.1:9001`. It knows paths like `/letters/7`, **without** `/api`. So `/api/letters/7?full=1` must arrive there as `/letters/7?full=1`.
- `/live` goes to the api **as it is**. It is a WebSocket. This line can be silent for 10 minutes and must stay open.

What both programs need to know about each request:

- `Host`: the name the caller used, `letters.night-post.example`.
- `X-Forwarded-Proto`: `https` or `http`, as the caller came in.
- `X-Forwarded-For`: the real address of the caller. The api believes the first address in this header, and callers can send such a header themselves. This nginx is the first machine a caller meets.

And photos of parcels, up to 20 MB, arrive at `POST /api/parcels`.

Fix `task.conf`. The check sends requests through a small model of nginx, it does not need nginx itself.

## Why it matters at work
There is a proxy in front of almost every service, and half of the strange bugs live there: wrong links, `413`, `504`, sockets that close after 60 seconds, rate limits that hit everybody at once because all callers look the same. One slash at the end of `proxy_pass` decides what the program behind it sees.
