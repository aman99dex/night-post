SELECT l.id, l.name
FROM letter l
WHERE NOT EXISTS (SELECT 1 FROM answer a WHERE a.letter_id = l.id AND a.sent = 1)
ORDER BY l.id;
