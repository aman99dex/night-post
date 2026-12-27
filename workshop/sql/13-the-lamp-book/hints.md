The second slip about the same lamp breaks the rule that a name is there once. An `INSERT` can say what should happen then. Look for `ON CONFLICT`.
---
`INSERT OR REPLACE` is short and tempting. It deletes the old row and writes a new one, so the note is gone, and with it everything that hangs on the row. You want to update the row that is there. The new values have a name in that part: `excluded`.
---
```
INSERT INTO lamp (name, state, seen_at) VALUES (:name, :state, :seen_at)
ON CONFLICT (name) DO UPDATE
SET state = excluded.state, seen_at = ..., changes = ...
WHERE excluded.seen_at ...
```
