INSERT OR REPLACE INTO lamp (name, state, seen_at, changes, note)
SELECT :name, :state, :seen_at,
       COALESCE((SELECT changes + 1 FROM lamp WHERE name = :name), 0),
       COALESCE((SELECT note FROM lamp WHERE name = :name), '')
WHERE NOT EXISTS (SELECT 1 FROM lamp WHERE name = :name AND seen_at >= :seen_at);
