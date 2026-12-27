SELECT id, name
FROM letter
WHERE COALESCE(town, '') <> 'Fern Gate'
  AND weight <= 500
ORDER BY id;
