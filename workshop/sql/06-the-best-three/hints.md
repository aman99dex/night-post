`WHERE` chooses rows first, windows number the rows that are left. So when `WHERE` runs there is no `place` yet. Where could a second `WHERE` stand that runs later?
---
Give the places in a `WITH` part, or in a subquery, and filter outside. Then check the function: there are three that number rows, and they treat ties in three ways.
---
`ROW_NUMBER` gives 1, 2, 3, 4. `DENSE_RANK` gives 1, 2, 2, 3. The third one gives 1, 2, 2, 4.
```
WITH placed AS (SELECT ..., ...() OVER (PARTITION BY road ORDER BY letters DESC) AS place FROM courier)
SELECT ... FROM placed WHERE ...
```
