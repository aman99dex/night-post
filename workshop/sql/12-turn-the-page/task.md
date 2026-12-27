# Turn the page

The letters are shown at the window, newest first, 20 on a page. People complain: "I turned the page and saw the same letter again." New letters come in while they read, and everything moves down.

The table is `letter(id, posted_at, name)` with an index on `(posted_at, id)`. Many letters have the same `posted_at`, because the big sack is opened once an hour. Letters are ordered by `posted_at` and then by `id`, both from high to low.

Fix `task.sql`. The query returns one page: `id`, `posted_at`, `name`. The program gives it these parameters, use what you need:

- `:size`: how many letters fit on a page
- `:seen`: how many letters were shown on the pages before
- `:last_at` and `:last_id`: the `posted_at` and `id` of the last letter on the page before. For the first page they are later and bigger than every letter.

Somebody who turns page after page must see each letter that was there at the start exactly once, in order, no matter what comes in. And page 700 must cost about as much as page 1.

## In PostgreSQL
The same query works there, and the same index serves it: an index can be read backwards. Every column in the comparison must be `NOT NULL`. Written with `OR` instead of a pair, the condition is right too. SQLite still finds the place in the index then, but PostgreSQL starts at the top and filters. If one column goes up and the other goes down, a pair no longer fits: build the index in that mixed order and write the comparison by hand.

## Why it matters at work
This is called keyset pagination, or cursor pagination in the documentation of big APIs. The `next_cursor` they send you is a pair like `(last_at, last_id)`, packed into a text. The slow way reads and throws away everything before your page, and there is always one customer, or one crawler, who opens page 5,000.
