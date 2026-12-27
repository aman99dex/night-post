# The list at the back

The ledger has 20,000 letters now. When somebody asks for one letter, the clerk reads the whole book from the first page. The queue at the window reaches the street.

The tables:

- `customer(id, name)`: `id` is the primary key.
- `letter(id, code, customer_id, day, weight)`: `id` is the primary key, `customer_id` refers to `customer(id)`. `code` is the number on the receipt, a different one for each letter.

All day long, the window runs these two queries. You find them in `queries.sql` and you cannot change them:

1. the letter with one code
2. all letters of one customer

Write `CREATE INDEX` statements in `task.sql`, so that both queries **search** and neither of them **scans**. Only indexes that one of these queries uses may stay. Every index is one more list to update for each new letter, and letters never stop.

The check asks SQLite for its plan with `EXPLAIN QUERY PLAN` and shows it to you. Read it like this: `SCAN` reads everything, `SEARCH` goes straight to the rows. You can ask for a plan yourself: put `EXPLAIN QUERY PLAN` in front of any query.

## In PostgreSQL
The word is `EXPLAIN`, and `Seq Scan` is the slow one here. `EXPLAIN (ANALYZE, BUFFERS)` also runs the query and shows real times and pages read. Create an index on a live table with `CREATE INDEX CONCURRENTLY`, otherwise writes wait until it is ready. In both databases a primary key has an index, and a column that refers to another table gets none by itself.

## Why it matters at work
Most "the database is slow" tickets end here. The good answer is not "add an index", it is "here is the plan before and the plan after". The missing index on a foreign key is the classic: it makes joins slow, and deletes of the parent row too, because the database must look for children.
