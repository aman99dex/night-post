SELECT o.id, o.name, COUNT(*) AS letters, COUNT(l.late) AS late
FROM office o
JOIN letter l ON l.office_id = o.id
WHERE l.late = 1 AND COUNT(*) >= 3
GROUP BY o.name
ORDER BY late DESC, o.id;
