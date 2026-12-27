SELECT town, COUNT(*) AS letters
FROM letter
WHERE posted_at BETWEEN :month || '-01' AND date(:month || '-01', '+1 month', '-1 day')
GROUP BY town
ORDER BY letters DESC, town;
