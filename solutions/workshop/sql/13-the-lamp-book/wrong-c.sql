INSERT INTO lamp (name, state, seen_at)
VALUES (:name, :state, :seen_at)
ON CONFLICT DO NOTHING;
