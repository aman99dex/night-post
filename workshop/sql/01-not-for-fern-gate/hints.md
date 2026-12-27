Take letter 3. Its town is `NULL`. Is `NULL <> 'Fern Gate'` true, false, or something else? What does `WHERE` do with something else?
---
`WHERE` keeps a row only when the condition is true. A comparison with `NULL` is unknown, and `NOT` unknown is still unknown. So each of your two conditions needs a second way to become true.
---
`WHERE (town <> 'Fern Gate' OR town IS ...) AND (weight <= 500 OR ...)`. Keep the brackets: `AND` binds tighter than `OR`.
