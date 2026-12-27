SELECT DISTINCT l.id, l.name
FROM letter l
LEFT JOIN answer a ON a.letter_id = l.id
WHERE a.id IS NULL OR a.sent = 0
ORDER BY l.id;
