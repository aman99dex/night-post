# One list, two questions

Isolde Fenn allows one index on the letters. One. "How many lists do you update when a letter comes in?" she asks, and there is no good answer above two.

The table is `letter(id, town, day, weight, sender)`, with 20,000 letters. The two queries are in `queries.sql`, and you cannot change them:

1. for one town and a range of days: the total weight of each day, in order of the day
2. how many letters one town has

Write one `CREATE INDEX` in `task.sql` that serves both. For query 1, the plan must show all of this:

- `SEARCH` with `town=?` **and** a range on `day`, so only the needed part of the list is read.
- `USING COVERING INDEX`: everything the query needs stands in the index, and the table itself is never opened.
- no `USE TEMP B-TREE`: the rows come out of the index in the right order, so nothing is sorted.

The index that is there now holds the right columns. Look at what the plan does with them.

## In PostgreSQL
The rule for the order of the columns is the same. There a covering read is called `Index Only Scan`, and `CREATE INDEX ... (a, b) INCLUDE (c)` carries a column along that is not used for searching. It still looks into the table for pages that changed since the last `VACUUM`. Since version 18, PostgreSQL can also skip over a missing first column if that column has few different values. SQLite does this only after `ANALYZE`. Do not build on it.

## Why it matters at work
Five indexes with one column each do not add up to one good index. The order of the columns decides, and one well-ordered index often replaces three. "In which order would you put the columns, and why?" is a standard interview question, and this exercise is the answer with proof.
