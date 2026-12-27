SELECT id, name
FROM letter
WHERE (town <> 'Fern Gate' OR town IS NULL)
  AND (weight <= 500 OR weight IS NULL)
ORDER BY id;
