SELECT c.id, c.name,
       (SELECT SUM(price) FROM parcel WHERE customer_id = c.id) AS billed,
       (SELECT SUM(amount) FROM payment WHERE customer_id = c.id) AS paid,
       (SELECT SUM(price) FROM parcel WHERE customer_id = c.id) - (SELECT SUM(amount) FROM payment WHERE customer_id = c.id) AS owes
FROM customer c
ORDER BY c.id;
