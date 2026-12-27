`OFFSET 20` means "skip 20 letters from the top". When a new letter lies on top, which letter is number 20 now?
---
Do not count from the top. Say where you stopped: "the letters that come after this one". A letter comes after it when its time is earlier, or when the time is equal and its id is smaller.
---
SQL can compare pairs, and it does it the way Python compares tuples: `WHERE (posted_at, id) < (..., ...)`. The first page needs no special case, because its parameters are bigger than every letter.
