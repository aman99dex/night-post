Look at two entries of one office on the same day. Their balances are equal. The window is sorted by `day`, and for `day` alone these two lines are the same moment.
---
Two repairs. First: give the window an order without ties. Second: `WHERE` runs before the windows, so the window never sees November. Compute the balance for all lines first, and choose the lines to show one step later.
---
```
WITH book AS (
  SELECT ..., SUM(coins) OVER (PARTITION BY office ORDER BY day, ...) AS balance
  FROM entry
)
SELECT ... FROM book WHERE ...
```
