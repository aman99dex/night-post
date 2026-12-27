SELECT id, posted_at, name
FROM letter
WHERE posted_at <= :last_at AND id < :last_id
ORDER BY posted_at DESC, id DESC
LIMIT :size;
