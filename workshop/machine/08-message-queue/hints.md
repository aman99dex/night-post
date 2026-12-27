Stage 1: a taken letter must stay somewhere until it is done. Give every letter a number when it is sent. A heap of free letters, sorted by this number, brings a late one back to its old place.

Keep a dict from receipt to letter for the taken ones. A new receipt for each `take`, for example from `itertools.count()`, makes all old ones worthless.
---
Stage 2: "the hold is over", "the delay is over" and "back after a delay" are the same event: at this time, look at that letter. One heap of `(time, ...)` is enough for all three. An entry can be out of date, because the letter was done meanwhile, so check it before you believe it. Do this check at the start of every call.

Stage 3: a row for each key, a `deque`. Only the first letter of a row takes part in the game. The others do not lie in any heap, so nobody has to walk over them. When the first one leaves the row, the next one steps in.
---
Stage 4: use one `threading.Condition` for everything. The waiting is a loop: tidy up, take a letter if one is free, otherwise wait. How long? Until the end of the wait, **or** until the first time in your heap, whichever comes first:

`self._news.wait(min(end, first_time) - now)`

And think about who has to call `notify_all`: `send` is not the only method that can make a letter free.
