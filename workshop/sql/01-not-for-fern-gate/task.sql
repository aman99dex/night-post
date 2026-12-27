SELECT id, name
FROM letter
WHERE town <> 'Fern Gate'
  AND NOT weight > 500
ORDER BY id;
