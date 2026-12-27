SELECT o.id, o.name, COUNT(*) AS letters, COUNT(l.late) AS late
FROM office o
JOIN letter l ON l.office_id = o.id
GROUP BY o.id, o.name
HAVING COUNT(l.late) >= 3
ORDER BY late DESC, o.id;
