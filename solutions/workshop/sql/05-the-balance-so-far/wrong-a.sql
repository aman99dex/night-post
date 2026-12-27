SELECT office, day, id, coins,
       SUM(coins) OVER (PARTITION BY office ORDER BY day, id) AS balance
FROM entry
WHERE day >= :from
ORDER BY office, day, id;
