`2 NOT IN (1, NULL)` means `2 <> 1 AND 2 <> NULL`. The first half is true. What is the second half, and what is the whole?
---
Do not compare with a list. Ask a yes or no question for each letter: is there a sent answer that points to it? `NULL` never points to anything, so it does no harm there.
---
`WHERE NOT EXISTS (SELECT 1 FROM answer a WHERE a.letter_id = ... AND ...)`. A `LEFT JOIN` with `WHERE a.id IS NULL` works too, if the test for `sent` stands in the `ON` part.
