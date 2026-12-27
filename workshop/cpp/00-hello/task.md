# The honest scale

The scale in the yard shows the average weight of a cart load. Two crates of 2 and 3 stones should average 2.5. The scale says 2, and the carters are not happy.

Open `task.cpp`. Make `average` return the exact average of the weights.

- `average({2, 3})` gives `2.5`
- `average({})` gives `0`

## Why it matters at work
In C++, a whole number divided by a whole number gives a whole number. The rest is thrown away without a warning. Prices, percentages and averages go wrong this way, a little at a time.
