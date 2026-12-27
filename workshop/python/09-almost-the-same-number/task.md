# Almost the same number

Agnes Thorne's barometer counts tiny steps, and its numbers are near 1,000,000,000. She writes one down every second. She does not say "stable". She says "probably", and means a number: the spread. Tonight the true spread is about 0.5. Your program says 26. For last night it stops with `expected a nonnegative input`, because it wanted the square root of a negative number.

The formula in `task.py` is correct on paper. A `float` keeps about 16 digits. When two big numbers that are almost equal are subtracted, the equal digits at the front vanish, and what is left is mostly rounding error.

Open `task.py`. No list of old readings may be kept, there are too many.

`Readings` collects numbers one at a time:

- `add(x)` takes one reading.
- `mean` is the average, and `deviation` is the sample standard deviation: the root of (sum of squared distances from the mean, divided by `count - 1`). With fewer than two readings it is `0.0`.
- `join(other)` adds everything `other` has seen, as if this object had seen it too. `other` does not change. This way ten huts can count on their own and be put together in the morning.

`trend(times, values)` returns the slope of the best straight line through the points (least squares): how much `values` change per second. The times are Unix timestamps, near 1,800,000,000. At least two of them differ.

Write the arithmetic yourself, without the module `statistics`.

## Why it matters at work
Timestamps, account totals and coordinates are big numbers with small differences. Averages and spreads of response times are kept in exactly this way, in one pass, with parts from many machines joined later. The rule to remember: take the distance from a middle point first, then square and add.
