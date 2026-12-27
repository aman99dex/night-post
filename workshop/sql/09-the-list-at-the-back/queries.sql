SELECT id, day, weight FROM letter WHERE code = :code;

SELECT c.name, l.id, l.day
FROM customer c
JOIN letter l ON l.customer_id = c.id
WHERE c.id = :customer;
