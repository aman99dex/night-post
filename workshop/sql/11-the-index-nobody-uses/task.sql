SELECT town, COUNT(*) AS letters
FROM letter
WHERE strftime('%Y-%m', posted_at) = :month
GROUP BY town
ORDER BY letters DESC, town;
