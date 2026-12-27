SELECT town, COUNT(*) AS letters
FROM letter
WHERE posted_at >= :month || '-01'
  AND posted_at < date(:month || '-01', '+1 month')
GROUP BY town
ORDER BY letters DESC, town;
