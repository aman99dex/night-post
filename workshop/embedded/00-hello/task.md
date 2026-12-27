# The gauge that goes round

Lowmere is a harbour city, and its engine room never stopped. Juno Marsh keeps it. She sleeps between interrupts and wakes up at once when something is wrong.

The boiler has three pressure gauges, and a panel that shows their average. Tonight the gauges say 200, 210 and 205. The panel says 34. Juno is already putting on her boots.

Open `task.c`. Make `average` return the average of the readings, rounded down.

- readings 200, 210 and 205 give `205`
- a `count` of 0 gives `0`

If you come from Python, this is the C you need today:

- `uint8_t` is a whole number of exactly 8 bits, 0 to 255. There are also `uint16_t`, `uint32_t`, and `int32_t` with a sign. A number in C has a size, and it never grows.
- `const uint8_t *readings` is a pointer: the address of the first reading. `readings[2]` is the third one. A pointer does not know how many there are, so `count` comes with it.
- There is no `main` in your file. `check.py` compiles `task.c` with gcc, joins it with `sim.c`, which plays the board, and runs the result. You can read every file. `printf` works too, if you add `#include <stdio.h>`.

## Why it matters at work
Small chips have little memory, so firmware is full of 8-bit and 16-bit numbers. An unsigned number that grows too large starts again at 0, and the compiler says nothing. Python never does this, so your eyes are not trained for it yet. In 1996 the first Ariane 5 rocket was lost because a number was too large for the 16 bits it was put into.
