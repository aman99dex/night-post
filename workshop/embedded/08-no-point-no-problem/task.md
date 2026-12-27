# No point, no problem

The chip in the engine room can multiply whole numbers. It has no unit for numbers with a point, no `float` and no `double`. A program that uses them still works on such a chip, but every step becomes a call to a slow library. Juno's pump control needs 4,000 products in a second, and it needs its sleep.

So we store the numbers as whole numbers, counted in small steps. The format here is **Q16.16**: an `int32_t` that counts steps of 1/65536.

| Real number | Stored as |
|---|---|
| 1 | 65536 |
| 1.5 | 98304 |
| -0.25 | -16384 |

It is the same trick as counting money in cents. Adding is just adding. Multiplying is where it goes wrong: 1.5 times 1.5 is `98304 * 98304`, which does not fit into 32 bits, and it counts steps of 1/65536 of 1/65536.

Repair the two functions in `task.c`.

1. `q16_mul(a, b)` returns the product, rounded to the nearest step. When the true value lies exactly between two steps, both are fine.
2. `q16_div(a, b)` returns the quotient. It may be wrong by less than one step.
3. A result that is too large or too small for the format becomes `Q16_MAX` or `Q16_MIN`. A pump that should run a little too fast must not run backwards.
4. A division by zero gives `Q16_MAX` when `a` is 0 or more, and `Q16_MIN` when it is below 0.

The check compiles your file for a chip without a floating point unit, so `float` and `double` are refused. It also watches for undefined behaviour: a signed number that grows too large, or a shift of a negative number to the left.

## Why it matters at work
Motor control, audio, sensor chips and small neural networks on cheap hardware all calculate this way. So do trading systems: a price is a whole number of ticks, because 0.1 has no exact place in a `double`. The two questions are always the same: how large can the result in the middle become, and what happens at the edge?
