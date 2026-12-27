Tables first. The words you need are `PRIMARY KEY`, `NOT NULL`, `CHECK (...)` and `REFERENCES`. SQLite puts the text `many` into an `INTEGER` column without a word, unless the table ends with `) STRICT;`.
---
Now `move`. `with db:` commits at the end of the block, and rolls back if an exception leaves the block. One block around all three writes is "all or nothing". And the coins: between your `SELECT` and your `UPDATE` there is room for another clerk. Can the `UPDATE` itself check that there is enough?
---
```
with db:
    took = db.execute('UPDATE jar SET coins = coins - ? WHERE name = ? AND ...', ...)
    if took.rowcount != 1:
        raise Refused(...)
    ...
```
The constraints raise `sqlite3.IntegrityError`. Catch it outside of the `with` block and raise `Refused` from it.
