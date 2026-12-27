SELECT l.id, l.name
FROM letter l
LEFT JOIN answer a ON a.letter_id = l.id
WHERE a.id IS NULL
ORDER BY l.id;
