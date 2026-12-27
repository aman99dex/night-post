WITH placed AS (
  SELECT road, DENSE_RANK() OVER (PARTITION BY road ORDER BY letters DESC) AS place, name, letters
  FROM courier
)
SELECT road, place, name, letters
FROM placed
WHERE place <= 3
ORDER BY road, place, name;
