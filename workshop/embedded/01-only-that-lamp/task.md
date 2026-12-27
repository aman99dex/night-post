# Only that lamp

In Python you call a function to switch on a lamp. On a small chip there is no function. There is an address, and somebody has soldered lamps to its bits. Write a number to that address and eight lamps change at once.

Juno wanted lamp 3 on. Lamp 3 went on, and all the others went out.

`board.h` has the address:

```c
#define PANEL (*(volatile uint32_t *)0x40020014)
```

Read it from the inside: take the number `0x40020014`, treat it as the address of a 32-bit value, and `*` goes to that value. So `PANEL` looks like a variable, but it is a piece of hardware. That is a **register**. The word `volatile` gets its own exercise, right after this one.

What is on the panel:

| Bits | What |
|---|---|
| 0 to 7 | one lamp each, 1 is on |
| 8 to 10 | speed of the pump, a number from 0 to 7 |
| 11 to 31 | belong to other people, leave them as they are |

Open `task.c` and write five functions.

1. `lamp_on(n)`, `lamp_off(n)` and `lamp_toggle(n)` change lamp `n` and nothing else.
2. `lamp_is_on(n)` tells if lamp `n` is on.
3. `pump_speed(level)` puts `level` into bits 8 to 10. A level above 7 counts as 7.

Every function that changes something writes to `PANEL` exactly once. The pump follows every write, so a speed of 0 in the middle, even a short one, makes it stumble.

The tools are `&` (and), `|` (or), `^` (one or the other), `~` (all bits turned round) and `<<` (move to the left). They work as in Python.

## Why it matters at work
Every driver ever written is made of these four lines: set, clear, toggle, and replace a field. You also meet them far away from hardware: file permissions, network masks, feature flags, and chess programs. In an interview you should be able to write them without thinking.
