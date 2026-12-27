WITH billed AS (
  SELECT customer_id, SUM(price) AS total FROM parcel GROUP BY customer_id
), paid AS (
  SELECT customer_id, SUM(amount) AS total FROM payment GROUP BY customer_id
)
SELECT c.id, c.name,
       COALESCE(b.total, 0) AS billed,
       COALESCE(p.total, 0) AS paid,
       COALESCE(b.total, 0) - COALESCE(p.total, 0) AS owes
FROM customer c
LEFT JOIN billed b ON b.customer_id = c.id
LEFT JOIN paid p ON p.customer_id = c.id
ORDER BY c.id;
