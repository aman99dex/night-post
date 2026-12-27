# The clerk who always guesses

The processor does not like to wait. When it meets an `if`, it guesses the answer and runs ahead. When the guess was wrong, it throws the work away and starts again, about 15 to 20 cycles later. A good guess is free.

Prices and trades from the harbour have no pattern. Buy, sell, sell, buy. Half of the guesses are wrong.

Rewrite the three functions in `task.cpp` so that they ask nothing about the data. No `if`, no `? :`, no `&&` and `||` on the numbers, and no function that does this inside, such as `std::min`.

- `net(trades)`: the bought quantity minus the sold quantity. `side` is `'B'` or `'S'`.
- `clamp(x, low, high)`: `x`, but not below `low` and not above `high`.
- `level(stairs, price)`: how many of the 64 sorted numbers are at most `price`. It may use **7 comparisons**, not more.

A comparison itself is no guess. It is an ordinary calculation with the result 0 or 1. It only becomes a guess when the way of the program depends on it. `Num` is a number that shows this: `a < b` gives a `Yes`, `(a < b).num()` gives 1 or 0 as a normal number, and using one of them to decide in an `if` is counted.

A loop with a fixed number of rounds is fine, because it is easy to guess.

## Why it matters at work
In a parser, a filter or a book, one hard guess can cost more than all the arithmetic around it. Arithmetic without branches is also what the compiler can turn into SIMD. Be careful in real life: g++ may turn your `? :` into a `cmov` without a branch, or your arithmetic back into a branch, so look at the assembly and measure. And when the data does have a pattern, the branch is the faster one: a good guess is free, and `cmov` always waits for both values.
