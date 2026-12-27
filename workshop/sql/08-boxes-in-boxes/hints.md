A recursive query has two halves. The first half is where you start: the box itself. The second half says how to get from the boxes you have to the next ones.
---
The second half joins `box` with the result so far: which boxes stand inside one that I already have? Between the halves stands `UNION ALL` or `UNION`. One of them throws away rows that were there before. What does that do to a loop?
---
```
WITH RECURSIVE inner_boxes(id, name) AS (
  SELECT id, name FROM box WHERE id = :box
  UNION ...
  SELECT b.id, b.name FROM box b JOIN inner_boxes i ON b.inside = ...
)
SELECT ...
```
