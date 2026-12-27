WITH RECURSIVE inner_boxes(id, name, inside) AS (
  SELECT id, name, inside FROM box WHERE id = :box
  UNION
  SELECT b.id, b.name, b.inside FROM box b JOIN inner_boxes i ON b.id = i.inside
)
SELECT id, name FROM inner_boxes ORDER BY id;
