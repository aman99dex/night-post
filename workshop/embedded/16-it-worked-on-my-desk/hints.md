Take the lines that the check names, one at a time. For each of the first three ask: for which input does the calculation in the middle leave the range of its type, although the result would fit? In `newest`, put `at = 2` and `back = 5` into the brackets.
---
`middle`: calculate in 64 bits. `first_lamps`: the shift by 32 is the only bad one, so treat it alone, or shift a 64-bit 1. `newest`: in C, `-4 % 8` is -4 and not 4 as in Python. Add `HISTORY` before you take the rest.
---
The other two need no memory at all. A chain is a loop: `for (const pipe_t *p = first; p; p = p->next)`. And `send_report` collects 4,096 bytes only to send them one by one afterwards. Send each character at the moment you have it.
