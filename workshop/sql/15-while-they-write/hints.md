`expand` may only add: the new table, two new columns that can still be `NULL`, an index, and something that keeps the new columns right when the old program writes. That something is two triggers, one `AFTER INSERT ON letter` and one `AFTER UPDATE OF address ON letter`. A short trick for addresses without a comma: look in `address || ', '`, there is always a comma in it.
---
`backfill`: letters that are not ready have `town_id IS NULL`. Choose `limit` of their ids, add the missing towns with `ON CONFLICT DO NOTHING`, then update those letters with values computed in SQL from `address`. Do it all in one transaction that begins with `BEGIN IMMEDIATE`, so no clerk changes an address between your reading and your writing.
---
`contract`: Most versions of SQLite cannot turn an old column into `NOT NULL`, so build a new table and swap it in. The order matters, because dropping `letter` with foreign keys on also deletes the stamps:
```
PRAGMA foreign_keys = OFF      -- does nothing inside a transaction, so do it before BEGIN
BEGIN IMMEDIATE                -- then: stop if a letter is not ready
CREATE TABLE letter_new (...)  -- with every constraint
INSERT INTO letter_new SELECT ...
DROP TABLE letter              -- its triggers and indexes go too
ALTER TABLE letter_new RENAME TO letter
CREATE INDEX ...
COMMIT, or ROLLBACK if anything failed. Then switch foreign keys on again.
```
