Take small numbers. A clock has only the hours 0 to 11. It was 10, and now it is 1. How many hours have gone by? Which calculation gives you 3 without an `if`?
---
Never ask "is now later than". Ask "how much later". With unsigned numbers, `now - start` is right even when the counter has started again, because the subtraction runs over the same edge. For a deadline the difference can be a little below zero: read it as a number with a sign, `(int32_t)(now - deadline)`.
---
The 16-bit version has a trap of the language. C turns `uint16_t` into `int` before it calculates, so 5 - 65530 is -65525 and not 11. Cut the difference back to 16 bits with `(uint16_t)(now - start)` before you compare.
