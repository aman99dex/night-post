# The flag went up too early

A clerk writes a card, hangs it up and raises a small flag. Another clerk sees the flag and reads the card. It is empty. How can the flag be faster than the ink?

It can. The compiler and the processor may both change the order of work, as long as one thread alone cannot notice. On your computer the old code may run for years. On an ARM server it may fail on the first busy day.

`Board` in `task.cpp` uses no lock. It has two mistakes. Correct them.

1. Two clerks may take the same hook. Asking and taking must be **one** step.
2. The reader must be sure that the writing is finished. Choose the right memory orders for `ready_`.

Use the weakest order that is still correct. `memory_order_seq_cst` is not needed here, and neither is a lock.

| Order | Meaning |
|---|---|
| `relaxed` | this one variable is safe. It says nothing about any other variable |
| `release` (store) | everything I wrote before is finished. Take it along with this value |
| `acquire` (load) | when I see a value that was released, I also see everything that was written before it |
| `seq_cst` (used when you name none) | acquire and release, and all threads agree on one order of all such steps |

The types `watched::atomic` and `watched::plain` work like `std::atomic` and a normal variable. They also write down what each clerk can know. No real threads are needed, so the result is the same every time.

## Why it matters at work
Publishing with a flag is inside almost everything that is fast: `std::call_once`, lock-free queues, the counter in `std::shared_ptr`, logging libraries. In normal code, take a mutex first. When you do use atomics, start with the default order, which is the safest, and only go weaker when you can say in one sentence which release belongs to which acquire. That sentence is also a common interview question.
