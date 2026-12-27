The index is sorted by `posted_at`. The query asks for `strftime('%Y-%m', posted_at)`, which is something else. SQLite has to compute it for every letter before it can compare.
---
Leave `posted_at` alone on its side. A month is a stretch of time: from its first moment up to the first moment of the next month. Which two comparisons say that? What about a letter on the last day at 23:40?
---
`WHERE posted_at >= :month || '-01' AND posted_at < date(..., '+1 month')`. Use `<` with the start of the next month, not `<=` with the last day.
