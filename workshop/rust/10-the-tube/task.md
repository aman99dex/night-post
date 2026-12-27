# The tube

A pneumatic tube runs from the clerks upstairs to the packing table. Clerks put letters in, the packer takes them out. Last night the packer waited until sunrise for a letter that nobody was going to send. The week before, forty thousand letters stood in the tube and the pipe burst.

A channel moves values from one thread to another, like `queue.Queue` in Python. The value itself moves, so there is nothing to lock. `mpsc` means many producers, single consumer.

- `mpsc::channel()` gives a sender and a receiver. The tube has no limit.
- `mpsc::sync_channel(n)` holds at most `n` values. When it is full, `send` waits.
- `for x in receiver` goes on until every sender is dropped. That is how the packer learns that the shift is over. No special "stop" letter is needed.
- When the receiver is dropped, `send` gives back an `Err`. That is how a clerk learns that nobody listens any more.

Open `task.rs`:

- `gather` starts one thread per clerk and returns all letters, sorted. Now it never comes back.
- `belt` lets another thread take letters from the source, while `handle` works on them here, in order. At most `waiting` letters may stand in the tube (0 is allowed: then every letter goes from hand to hand). When `handle` gives back `false`, the belt stops, also when the source has no end. `belt` returns only when its thread has ended, and that thread must not panic.

## Why it matters at work
Between a fast part and a slow part there is always a queue. Without a limit, the queue is where the memory goes, usually at three at night. A full queue that makes the sender wait is called backpressure, and it is the same idea in Kafka consumers, TCP and async streams. The other half is stopping: a program that cannot shut down cleanly gets killed by its supervisor and loses the work in its hands. Most hanging shutdowns are one forgotten sender.
