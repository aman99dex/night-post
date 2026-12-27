SELECT id, name
FROM box
WHERE id = :box OR inside = :box
ORDER BY id;
