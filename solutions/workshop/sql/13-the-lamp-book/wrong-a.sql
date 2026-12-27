INSERT OR REPLACE INTO lamp (name, state, seen_at, changes)
VALUES (:name, :state, :seen_at, COALESCE((SELECT changes + 1 FROM lamp WHERE name = :name), 0));
