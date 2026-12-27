SELECT id, posted_at, name
FROM letter
WHERE id < :last_id
ORDER BY posted_at DESC, id DESC
LIMIT :size;
