WITH RECURSIVE inner_boxes(id, name) AS (
  SELECT id, name FROM box WHERE id = :box
  UNION
  SELECT b.id, b.name FROM box b JOIN inner_boxes i ON b.inside = i.id
)
SELECT id, name FROM inner_boxes ORDER BY id;
