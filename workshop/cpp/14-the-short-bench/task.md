# The short bench

Writers put letters on a bench. Carriers take them away. When the carriers are slow, the pile grows up to the ceiling, and one night it falls. When the writers are slow, the carriers look at an empty bench, decide that work is over and go home.

This is a machine coding task. Plan for 30 to 45 minutes. Turn `Bench` in `task.cpp` into a bounded queue that blocks.

- `push` waits while `room` things are on the bench. It never holds more.
- `pop` waits while the bench is empty. The oldest thing comes first.
- `close` ends the night. After it, `push` returns `false`. `pop` still gives out what is left, and then returns nothing (`std::nullopt`).
- `close` wakes up everybody who waits, writers and carriers.
- It works with many writers and many carriers, and with things that cannot be copied, such as `std::unique_ptr`.
- Waiting means sleeping. No loop that asks again and again. The check measures how busy the waiting threads keep the processor.

You know `std::mutex`, `std::unique_lock` and `std::condition_variable` from exercise 12. Before you type, write down two sentences: "push may go on when ...", "pop may go on when ...". They are the conditions of your two waits.

## Why it matters at work
This little class is inside every thread pool, log writer and data pipeline. The limit is the important part. A queue without a limit hides a problem until the memory is full. A queue with a limit slows the sender down, and that is called backpressure. Python has it as `queue.Queue(maxsize)`, Go as a channel with a buffer, and Kafka clients block in the same way. "Write a bounded blocking queue, and shut it down cleanly" is one of the most frequent questions about threads.
