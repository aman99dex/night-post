# Nobody answered

Some letters to the office were never answered. Isolde Fenn wants to know how many. The ledger says: none, we are perfect. Isolde has asked "how many?" again, more slowly.

The tables:

- `letter(id, name)`
- `answer(id, letter_id, sent)`: `sent` is `1` for an answer that left the house and `0` for a draft. A letter can have several answers. On some old answers nobody noted which letter they belong to: there `letter_id` is `NULL`.

Fix `task.sql`. It must return `id` and `name` of every letter without a sent answer, smallest `id` first. A letter that has only drafts is not answered. Each letter appears once.

## In PostgreSQL
Same empty result, for the same reason. How you write this question also decides the speed there. A good form becomes an anti-join in the plan, one pass over both tables. `NOT IN` with a subquery often does not, because of the `NULL` rule you are about to meet.

## Why it matters at work
"Which rows have no partner?" is everywhere: orders without an invoice, users without a login, files without an owner. A query like the one in `task.sql` works for years, until one single `NULL` lands in the other table. Then it returns nothing, and nothing looks like good news.
