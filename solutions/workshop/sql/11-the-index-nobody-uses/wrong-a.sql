SELECT town, COUNT(*) AS letters
FROM letter
WHERE posted_at LIKE :month || '%'
GROUP BY town
ORDER BY letters DESC, town;
