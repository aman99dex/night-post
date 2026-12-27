# Boxes in boxes

Corvin Ash, the librarian, packed the old books away in boxes, and the boxes in bigger boxes. If there is a fire, they want one list per box: everything that leaves the house when this box is carried out. Corvin has seen one fire. That was enough.

The table is `box(id, inside, name)`. `inside` is the `id` of the box it stands in, or `NULL` when it stands on the floor.

Fix `task.sql`. It gets a parameter `:box` and must return `id` and `name` of that box and of everything in it, at any depth, smallest `id` first.

The query as it stands looks one level deep. Adding a second level by hand is not the answer: some boxes go down 1,000 levels. And one warning from Corvin: somebody wrote that box 7 stands in box 9, and that box 9 stands in box 7. This is not possible, but it is in the book. Your query must end anyway, and list each box once.

## In PostgreSQL
The same `WITH RECURSIVE`. The word `RECURSIVE` is required there, SQLite also works without it. PostgreSQL 14 and newer have a `CYCLE` clause that marks rows of a loop, for queries that also carry a depth or a path.

## Why it matters at work
Folders, comment threads, categories, who reports to whom: any table with a `parent_id` asks this question. Without recursion the program sends one query per level, or worse, one per row. With recursion and no care about loops, one bad row keeps a database core busy until somebody notices.
