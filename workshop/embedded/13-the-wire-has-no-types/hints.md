Print what the old code sends for pump 7 and look at the bytes one by one. Where are the gaps, and which byte of a number comes first? Then forget the struct. Write byte 0, then byte 1, and so on.
---
A number is taken apart with shifts: `value >> 8` is the high byte of 16 bits, `value & 0xFF` the low one. Shifts work on the value, so they give the same bytes on every machine. Put it together again with `in[1] << 8 | in[2]`.
---
Three small traps. A byte becomes an `int` before the shift, and `in[5] << 24` can hit the sign bit: write `(uint32_t)in[5] << 24`. The temperature has 16 bits on the wire and 32 in the struct: go through `(int16_t)` so that the sign comes along. And check `length` before you read a byte, and `in[9]` before you believe it.
