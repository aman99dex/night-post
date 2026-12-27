SELECT a.id, a.name FROM box a WHERE a.id = :box
UNION
SELECT b.id, b.name FROM box b WHERE b.inside = :box
UNION
SELECT c.id, c.name FROM box b JOIN box c ON c.inside = b.id WHERE b.inside = :box
UNION
SELECT d.id, d.name FROM box b JOIN box c ON c.inside = b.id JOIN box d ON d.inside = c.id WHERE b.inside = :box
ORDER BY 1;
