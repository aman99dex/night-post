`PANEL = 1u << n` writes all 32 bits, and 31 of them are 0. You need the old value too. `1u << n` alone is a mask: a number with a 1 in just one place.
---
`old | mask` puts a 1 in that place and leaves the rest. `old & ~mask` puts a 0 there. `old ^ mask` turns it round. For the speed you have to take the old three bits out before you put the new ones in. What does `5 | 2` give, and why is that not 2?
---
A mask of three ones at bit 8 is `7u << 8`. Read the panel into a variable, clear the field in the variable, put the new level in, and write the variable back once:

```c
uint32_t panel = PANEL;
panel &= ~(7u << 8);
/* ... one line is missing here ... */
PANEL = panel;
```
