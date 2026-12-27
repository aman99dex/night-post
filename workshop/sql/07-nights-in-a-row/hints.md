Write the nights of one lamp on paper as day numbers: 3, 4, 5, 9, 10. Under them write 1, 2, 3, 4, 5. Subtract. What do you see?
---
Inside one stretch both rows grow by one each step, so the difference stays the same. After a gap it jumps. That difference is a name for the stretch, and you can group by it. Numbers from `ROW_NUMBER` only work if each night is there once.
---
```
WITH once AS (SELECT DISTINCT lamp, night FROM burning),
     named AS (SELECT lamp, night, julianday(night) - ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...) AS stretch FROM once)
SELECT lamp, MIN(night) AS first_night, ...
GROUP BY lamp, ...
```
