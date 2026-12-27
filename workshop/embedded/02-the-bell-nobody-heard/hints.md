Which three things in this file can change, or are watched, without the compiler knowing?
---
One word, in three places: the flag, and what the two pointers point to. The order of the words matters. In `uint32_t *volatile p` the pointer may change. In `volatile uint32_t *p` the value at the other end may change.
---
This is how it looks for a door with a lamp above it:

```c
static volatile bool door_open = false;                                  // an interrupt changes it
static volatile uint32_t *const LAMP = (volatile uint32_t *)0x40002000;  // a register
```

Now do the same for the three things in `task.c`. The functions stay as they are.
