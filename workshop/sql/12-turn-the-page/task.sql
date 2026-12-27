SELECT id, posted_at, name
FROM letter
ORDER BY posted_at DESC, id DESC
LIMIT :size OFFSET :seen;
