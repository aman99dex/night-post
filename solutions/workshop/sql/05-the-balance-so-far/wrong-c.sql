WITH book AS (
  SELECT office, day, id, coins,
         SUM(coins) OVER (ORDER BY office, day, id) AS balance
  FROM entry
)
SELECT office, day, id, coins, balance
FROM book
WHERE day >= :from
ORDER BY office, day, id;
