SELECT id, posted_at, name
FROM letter
WHERE :seen = 0 OR (posted_at, id) < (:last_at, :last_id)
ORDER BY posted_at DESC, id DESC
LIMIT :size;
