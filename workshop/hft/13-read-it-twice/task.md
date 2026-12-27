# Read it twice

One thread writes the newest price on a board, thousands of times each second. Others read it. The writer must never wait for a reader. So the readers take a risk: they read, and then they check that nobody wrote in the meantime.

The board has a version number. The writer makes it odd, writes the three numbers, and makes it even again. A reader looks at the version, copies the numbers and looks at the version again. When it is the same even number, the copy is good. When not, `try_read` returns `std::nullopt` and the caller tries again. This is a seqlock.

The idea in `task.cpp` is right, and it runs well on your laptop. By the rules of C++ it is wrong twice.

1. **A data race.** Writer and reader touch the same ordinary variable at the same time. That is undefined behaviour, even when the reader throws the copy away. The three numbers must be atomic. `relaxed` is enough for a single one.
2. **The order.** With `relaxed` numbers, the check at the end is worth nothing yet. The reader may see a new number and still the old version. Two places are open: the numbers may become visible before the odd version, and the second look at the version may happen before the numbers were read.

An `acquire` load only holds back what comes **after** it, and a `release` store only what comes **before** it. Here you need the other direction. That is what `std::atomic_thread_fence` is for:

- `fence(release)`, then relaxed stores: whoever sees one of these stores, and then runs `fence(acquire)`, also knows everything that was written before the first fence.

In this exercise the types are called `weak::atomic` and `weak::plain`, and the fence is `weak::fence(order)`. They are a model of the C++ rules: a load may return every value that the rules allow, also an old one. The check tries **all** possible combinations. It needs no luck and no ARM machine.

`seq_cst` is not needed. The writer never waits, and `try_read` tries only once.

## Why it matters at work
Seqlocks hand out the newest price, the time and the state of a book to many readers. The Linux kernel uses one for the clock. The version with ordinary data is in many code bases, works on x86 for years and breaks with a new compiler or on ARM. "Is there a data race in your seqlock?" is a real interview question, and Hans Boehm wrote the paper with the answer in 2012. On x86 all these fences cost no instruction: they only hold back the compiler. Note that the thread sanitizer of g++ does not understand fences.
