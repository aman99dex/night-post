SELECT c.id, c.name,
       COALESCE(SUM(p.price), 0) AS billed,
       COALESCE(SUM(y.amount), 0) AS paid,
       COALESCE(SUM(p.price), 0) - COALESCE(SUM(y.amount), 0) AS owes
FROM customer c
LEFT JOIN parcel p ON p.customer_id = c.id
LEFT JOIN payment y ON y.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;
