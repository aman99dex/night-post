# The long hall

A clerk has to add up the weight of 10,000 parcels. For each one he walks down the hall, brings the parcel to his desk, reads one number and carries it back. The number is as big as a stamp. The parcel has a long note glued to it.

The processor works like this clerk. It never brings one number from the big memory. It brings a **line** of 64 bytes. If the next number is in the same line, it is free. If not, the next walk costs a hundred times more than an addition, or worse.

Change `task.cpp` so that fewer lines are brought. The results stay the same.

- `sum_of_heights`: 600 x 600 numbers. Good is about 22,500 lines, because 16 numbers fit into one line. Today it is 360,000.
- `total_weight` and `count_in_zone`: 10,000 parcels. Allowed are 1,400 lines each. Today it is 10,000. Every parcel must keep its note.

`Cell<int>` is an `int` that reports each reading to a small model of the cache. Keep the numbers in `Cell`, and read them from there. The check counts lines and does not use a clock, so your result is the same on a busy computer.

The model is simple. A real processor has two or three levels of cache and guesses which line comes next, so walking straight ahead is even better there than here.

## Why it matters at work
Two programs with the same number of steps can differ by ten times, only because of the order in memory. This is why `std::vector` beats `std::list` almost always, why NumPy and Pandas keep each column in one block, and why analytic databases store columns and not rows. In interviews the two ideas have names: "structure of arrays instead of array of structures", and "loop order".
