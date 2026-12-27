In `gather`, count the senders. Each clerk has a clone, and there is one more. When does that one go away?
---
For `belt`, use the channel with a limit. Then look at what happens when `handle` says stop: the thread may be waiting inside `send`. It wakes up with an `Err` when the receiver is dropped. So in which order do you drop and join?
---
In the thread: `if tube.send(letter).is_err() { break; }`. At the end of `belt`: `drop(basket)` first, then `join()`. In `gather`, `drop(tube)` after the loop.
