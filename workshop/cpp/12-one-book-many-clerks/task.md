# Four clerks, one book

Four clerks write into one book. Clerk A reads "12 letters". Clerk B reads "12 letters" too. Both add one, both write 13. A letter has disappeared, and nobody did anything wrong.

In the next room, a packer waits for crates. Somebody rang the bell before he sat down. He is still waiting.

Repair both classes in `task.cpp`.

1. `Ledger`: only one clerk at the book at a time. Reading, adding and writing must be **one** step for everybody else, and `letters_for` must not read while somebody writes.
2. `Arrivals`: `wait_for(n)` returns when at least `n` crates have arrived, never earlier. It returns at once when they are already there. All packers whose number is reached must wake up. Until then they sleep, and do not ask again and again.

The tools:

```cpp
std::lock_guard lock(mutex_);             // locked until the closing }
std::unique_lock lock(mutex_);            // the same, but a condition variable can open it
ready_.wait(lock, [&] { return done_; }); // sleeps with the mutex open, comes back when done_ is true
```

A condition variable remembers nothing. When it rings and nobody sleeps, the ring is lost. The truth is in the variable behind the mutex, so `wait` must look at that first.

New if you come from Python: the usual Python has one lock around the whole interpreter, and even there "read, add, write" is not one step. C++ has no such lock. Two threads that touch the same data without a lock, when one of them writes, are a data race, and then the program has no defined meaning at all.

## Why it matters at work
"Read, change, write back" without a lock loses updates in C++, in Redis and in a database. And a forgotten wake-up is the typical reason why a service stops at 3 in the morning without an error: everybody waits, and nobody will ever ring again. The check only sees such a thing when it is lucky, so it slows the book down to make bad luck certain.
