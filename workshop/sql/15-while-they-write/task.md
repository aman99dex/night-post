# While they write

This is the long one. Take an hour, and paper.

Since the first day, the office writes each address in one line: `Fern Gate, Mill Lane 4`. Now Isolde wants to know how many letters go to each town, and she wants it to be a real answer. So the towns need a table of their own. The window does not close for this. Clerks with the **old program** keep writing while you work, and some of them will not have the new program before the end.

The tables today:

```
letter(id INTEGER PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL)
stamp(id INTEGER PRIMARY KEY, letter_id NOT NULL REFERENCES letter(id) ON DELETE CASCADE, pennies)
```

The tables when you are done:

- `town(id, name)`: each name once.
- `letter(id, name, town_id, street)`: `town_id` refers to `town`, and an index on `town_id` exists. `name`, `town_id` and `street` cannot be `NULL`. `address` is gone. Every letter keeps its `id`.
- `stamp` as before, with every stamp.

The town is the text before the first `, `. The rest is the street, and it may hold more commas. An address without a comma is only a town, and its street is the empty text.

Write three functions in `task.py`. Each gets a `sqlite3` connection with foreign keys switched on, and leaves no transaction open.

1. **`expand(db)`** adds what is new and does not go through the old letters. After it, the old program must work as before. It inserts and updates `name` and `address`, reads them, deletes letters, and knows nothing about towns.
2. **`backfill(db, limit)`** fills in the new columns for at most `limit` letters, commits, and returns how many letters it did. The check calls it again and again until it returns `0`. Between the calls the old program writes: new letters, and new addresses for letters you have already done.
3. **`contract(db)`** makes the last step to the tables above. If a letter is not ready, it raises an error and changes nothing.

SQL you may need: `instr(address, ', ')` gives the position of the first comma or `0`, `substr(text, start, length)` cuts, and a trigger runs your SQL whenever somebody writes, no matter with which program.

## In PostgreSQL
The same three steps, with other tools. `ALTER TABLE` can do more there, so nobody rebuilds a table by hand: add `CHECK (town_id IS NOT NULL) NOT VALID`, then `VALIDATE CONSTRAINT`, then `SET NOT NULL`. Build the index with `CREATE INDEX CONCURRENTLY`. Set a short `lock_timeout`, because an `ALTER TABLE` that waits makes everybody behind it wait too. Batches often use `FOR UPDATE SKIP LOCKED`.

## Why it matters at work
This is how a column changes in a system that never stops: expand, backfill, contract, also called parallel change. The one-step version works on your laptop and takes the site down, because old and new code run side by side in every deploy. In interviews it comes as "how would you rename a column with no downtime?"
