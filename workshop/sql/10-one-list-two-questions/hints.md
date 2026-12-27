Think of a phone book: sorted by last name, then by first name. It finds "all the Thornes" at once. How does it find "everybody called Agnes"? Your index is sorted by `day` first.
---
Columns that are compared with `=` come first. Then the one column with a range, because behind a range the list is no longer sorted in one piece. Then the columns that are only read.
---
Query 1 has `town = ...`, a range on `day`, and reads `weight`. Put them into `ON letter(..., ..., ...)` in exactly that order. Query 2 needs only the first of them.
