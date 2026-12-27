# Two clerks, one tray

Piet Okker of the short wire counts everything twice. Tonight he counts how often a tray is carried through the hall. Two clerks work at two desks. They never talk, and each has a counter of their own. But both counters lie on the same tray, and only one desk can have the tray.

Memory moves between the cores of a processor in **lines** of 64 bytes. To write one byte, a core needs the whole line for itself, and it is taken from every other core. When two cores write two different numbers in one line, the line flies back and forth, although nobody shares anything. This is called false sharing.

`Cell<T>` in `bus.h` works like a `T` and tells a small model of the cores when it is read or written. The model counts the moves. Change only how the fields lie in memory, in `task.cpp`:

1. **`Tally`**: one for each worker, side by side in an array. Each worker counts in their own. After the first touch, no line may move at all.
2. **`Desks`**: the numbers of a ring between one writer and one reader. The comments say who writes and who reads each field. Some moves are needed, because the reader has to hear news from the writer. All others are not. Use at most **128 bytes** for the whole struct.

`alignas(64)` before a struct or before a field makes it start at a new line. The size of a struct is always rounded up to its alignment.

## Why it matters at work
False sharing is the most famous performance bug that nobody can see in the code. Two threads can do less than one alone, and the profiler points at an innocent `++`. On Linux, `perf c2c` finds it. The fix is a layout: put together what one thread uses, and keep apart what two threads write. The C++ name for the number is `std::hardware_destructive_interference_size`. Many people simply write 64, or 128, because some Intel cores fetch lines in pairs and Apple's chips have lines of 128 bytes.
