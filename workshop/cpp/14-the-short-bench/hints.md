There are two reasons to wait, and two different groups wait. What has to happen before a writer can go on? What before a carrier?
---
Use two condition variables, for example `not_full_` and `not_empty_`. Each successful `push` rings for the carriers, each successful `pop` rings for the writers. Both waits must also end when `closed_` is true. What do you check first after waking up in `pop`: closed or empty?
---
In `push`: `not_full_.wait(lock, [&] { return closed_ || things_.size() < room_; });`, then `if (closed_) return false;`. In `pop` the wait looks the same with "closed or not empty", but after it, only an **empty** bench means the end. In `close`, one ring is not enough for a crowd.
