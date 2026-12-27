When `WHERE` runs, there are only single rows. "At least 3" is a question about a whole group. Which part of a query asks questions about groups?
---
If `WHERE l.late = 1` throws the punctual letters away, nobody can count them afterwards. Keep all rows, and count only the late ones inside the aggregate. `COUNT(x)` counts every `x` that is not `NULL`, and `0` is not `NULL`.
---
```
SELECT o.id, o.name, COUNT(*) AS letters, SUM(...) AS late
...
GROUP BY o.id, ...
HAVING ...
```
