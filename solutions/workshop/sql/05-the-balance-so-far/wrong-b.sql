WITH book AS (
  SELECT office, day, id, coins,
         SUM(coins) OVER (PARTITION BY office ORDER BY day ROWS UNBOUNDED PRECEDING) AS balance
  FROM entry
)
SELECT office, day, id, coins, balance
FROM book
WHERE day >= :from
ORDER BY office, day, id;
