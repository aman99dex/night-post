# The index nobody uses

"There is an index on the time," says Pim Vesper, the clockmaker, and laughs. "And your query walks past it, every single night." Pim finds many things funny.

The table is `letter(id, town, posted_at)`. `posted_at` is a text like `2026-11-30 23:40`. The index is `letter_by_time ON letter(posted_at)`. It is a good index. Nobody may add another one.

The query in `task.sql` gets `:month`, a text like `2026-11`, and counts the letters of that month for each town. The result is right, and it reads all 20,000 letters for it.

Rewrite the query. The result must stay exactly the same, for every month of the year, and the plan must show `SEARCH letter USING INDEX letter_by_time`.

SQLite has `date('2026-11-01', '+1 month')`, which gives `2026-12-01`. Text joins with `||`.

## In PostgreSQL
Same trap. There you would store a real `timestamptz` and write the next month as `:month_start + interval '1 month'`. If you cannot change the query, both databases can index the result of a function: `CREATE INDEX ... ON letter (lower(town))`. Then the query must use exactly the same expression.

## Why it matters at work
`WHERE lower(email) = ...`, `WHERE date(created_at) = ...`, `WHERE amount / 100 > ...`: each of them hides a column inside a calculation, and the index is of no use. An ORM writes such lines happily. Moving the calculation to the other side often makes a page a hundred times faster, without any new index.
