SELECT id, name
FROM letter
WHERE id NOT IN (SELECT letter_id FROM answer WHERE sent = 1)
ORDER BY id;
