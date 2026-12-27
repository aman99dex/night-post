SELECT road,
       ROW_NUMBER() OVER (PARTITION BY road ORDER BY letters DESC) AS place,
       name, letters
FROM courier
WHERE place <= 3
ORDER BY road, place, name;
