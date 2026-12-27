Stage 1: keep a second dict from value to the number of keys, and change it whenever the data changes. A `set` can change two of its entries: the old value loses one, the new value gets one.

Before you go on, move this into one small method, `_put(key, entry)`, that everything uses. The next stages will thank you.
---
Stage 2: do not copy the slate. Write down, for each open transaction, what stood there **before** the first change of each key: `undo[-1].setdefault(key, old)`. Rollback writes these old entries back. Commit hands them to the transaction outside, if there is one. Which of two old entries for the same key should win there?

A key that did not exist before also has an old entry: "nothing".
---
Stage 3: store the deadline next to the value, as one entry. A heap of `(deadline, key)` tells you who fades next. An entry in the heap can be out of date, so look into the data before you remove something. A key that fades is not a change made by the transaction, so it is not written into the undo log.

Stage 4: a lock that `begin` takes and the matching `commit` or `rollback` gives back. `threading.RLock` counts how often the same thread has taken it, and that fits nested transactions exactly.
