SELECT town, COUNT(*) AS letters
FROM letter
WHERE posted_at >= :month || '-01'
  AND strftime('%Y-%m', posted_at) = :month
GROUP BY town
ORDER BY letters DESC, town;
