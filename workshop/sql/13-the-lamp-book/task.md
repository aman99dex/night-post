# The lamp book

Runners bring news from the lamps: "the gate lamp is dark, seen at 21:40". Runners take different paths. Some arrive late with old news, some bring the same slip twice, and some lamps are not in the book yet.

The tables:

- `lamp(name, state, seen_at, changes, note)`: `name` is the primary key. `changes` starts at `0`, `note` starts empty. The keeper writes the notes by hand.
- `repair(id, lamp, what)`: `lamp` refers to `lamp(name)`, and when a lamp is removed from the book its repairs go too (`ON DELETE CASCADE`).

`task.sql` runs once for each slip, with `:name`, `:state` and `:seen_at` (a text like `2026-12-03 21:40`). Fix it. It must stay **one single statement**, because several clerks write slips at the same moment, and nothing may slip in between:

- A lamp that is not in the book gets a new row.
- Newer news replaces `state` and `seen_at` and adds 1 to `changes`.
- Old news, or a slip with the same `seen_at`, changes nothing.
- `note` and the repairs always stay.

## In PostgreSQL
SQLite copied this part from PostgreSQL, so the same statement works there. One difference: on the right side of `SET`, a column of the old row needs the name of the table in front, or PostgreSQL calls it ambiguous. PostgreSQL has no `REPLACE`. MySQL writes it as `ON DUPLICATE KEY UPDATE`. PostgreSQL 15 also brought `MERGE`, but with two clerks at the same moment `MERGE` can still fail with a duplicate key.

## Why it matters at work
Webhooks, queues and sync jobs deliver things twice and out of order. A handler that can take the same message again without harm is called idempotent, and this one statement is the smallest one there is. "First `SELECT`, then `INSERT` or `UPDATE`" looks the same in a test and breaks with two workers.
