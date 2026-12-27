# The long night log

Corvin Ash keeps one log for the whole night: one line per parcel, more lines than the small lamp-room machine has memory for. Your program is correct. It also reads the whole log before it says a word, and on the long night it dies.

Open `task.py`. Each line is `town,grams`, for example `Hollin,120`. Empty lines are skipped. Give the same answers with little memory, whatever the length of the log.

- `entries(path)` gives the entries one at a time, as `(town, grams)`. The first one arrives before the rest of the file is read. A reader may stop early and call `close()` on what `entries` gave, as on every generator. Then the file is closed too.
- `by_town(entries)` returns a dict: grams per town.
- `summary(entries)` returns `(count, heaviest, mean)`. For no entries at all it returns `(0, 0, 0.0)`.

`by_town` and `summary` must also work when `entries` can be walked **only once**.

The check measures memory with `tracemalloc`. The log has 15,000 lines, and your functions may use 200 KB at most.

## Why it matters at work
Exports, logs and query results grow until one day they do not fit, and the container is killed in the middle of the job. A generator holds one item at a time, so memory stays flat. `tracemalloc` is in the standard library and shows the peak, and also which line asked for the memory.
