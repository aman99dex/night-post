SELECT id, posted_at, name
FROM letter
WHERE (posted_at, id) < (:last_at, :last_id)
ORDER BY posted_at DESC, id DESC
LIMIT :size;
