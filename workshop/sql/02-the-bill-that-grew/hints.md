Take the `GROUP BY` and the sums away and look at the rows for Nell alone: `SELECT * FROM customer c LEFT JOIN ... WHERE c.id = 1`. How many rows are there, and how often do you see each parcel?
---
Every parcel meets every payment of the same customer. So make both sides small before they meet: one row per customer with the sum of the parcels, and one row per customer with the sum of the payments.
---
```
WITH billed AS (SELECT customer_id, SUM(price) AS total FROM parcel GROUP BY ...),
     paid AS (...)
SELECT c.id, c.name, COALESCE(b.total, 0) AS billed, ...
FROM customer c
LEFT JOIN billed b ON ...
```
