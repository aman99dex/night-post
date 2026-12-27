# The long table between two rooms

One thread hears the prices, another one decides. Between them stands a long table with 8 places. The first puts letters on it, the second takes them away, always in the same direction and around again. Nobody else touches the table, so no lock is needed.

This is a ring for a single producer and a single consumer. `written_` counts all letters that were ever put down, `taken_` all that were taken. They only grow. The place of letter number `n` is `n % Size`.

The logic of `Ring` in `task.cpp` is right. Two other things are not.

1. **Order.** Each side needs a promise from the other. The reader must be sure that the letter is written when it sees the new `written_`. The writer must be sure that the reader has finished with the old letter when it sees the new `taken_`. Choose the right memory orders. Use the weakest that are enough: `seq_cst` is not needed.
2. **Questions.** `push` reads `taken_` for every letter. But that number lives on the line of the other core, and a look can cost 50 nanoseconds or more. The writer can remember the last value that it saw. As long as there is room by that old number, there is certainly room now. Do the same in `pop`. When 8 letters are pushed and then 8 are popped, each side may ask at most **twice**.

`push` returns `false` when all 8 places are full. `pop` returns nothing when the table is empty.

`two::atomic` and `two::plain` work like `std::atomic` and a normal variable, and they write down what each thread can know. Keep these two types. The check runs both threads step by step in one real thread, so the result is the same every time. The exercise `13-flag-on-the-box` of the track `cpp` explains `release` and `acquire`.

## Why it matters at work
Trading systems hand work from thread to thread with rings like this one: no lock, no memory request, no system call, one store with `release` for each letter. On x86 even this store is an ordinary `mov`. In interviews, be ready to say which release belongs to which acquire, why the counters may simply grow, and what the remembered copies are good for. In real code the fields also lie on lines of their own, as in the exercise before.
