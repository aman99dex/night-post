WITH billed AS (
  SELECT customer_id, SUM(price) AS total FROM parcel GROUP BY customer_id
), paid AS (
  SELECT customer_id, SUM(amount) AS total FROM payment GROUP BY customer_id
)
SELECT c.id, c.name, b.total AS billed, p.total AS paid, b.total - p.total AS owes
FROM customer c
JOIN billed b ON b.customer_id = c.id
JOIN paid p ON p.customer_id = c.id
ORDER BY c.id;
