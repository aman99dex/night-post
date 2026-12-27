INSERT INTO lamp (name, state, seen_at)
VALUES (:name, :state, :seen_at)
ON CONFLICT (name) DO UPDATE
SET state = excluded.state,
    seen_at = excluded.seen_at,
    changes = lamp.changes + 1
WHERE excluded.seen_at > lamp.seen_at;
