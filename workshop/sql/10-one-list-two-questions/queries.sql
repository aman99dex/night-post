SELECT day, SUM(weight) AS weight
FROM letter
WHERE town = :town AND day >= :from AND day < :until
GROUP BY day
ORDER BY day;

SELECT COUNT(*) FROM letter WHERE town = :town;
