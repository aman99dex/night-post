Write a small function that answers one question about one slot: may it start at all? Which field must be checked before `crc32` may use it? In empty flash, `size` is 4,294,967,295.
---
A slot may start when it is healthy **and** is confirmed or has a try left. First filter both slots, then compare the versions of what is left. If you compare first and filter afterwards, you throw away the good old program together with the bad new one.
---
```c
uint32_t left = s->tries & 7u;
flash_clear(&s->tries, left & (0u - left));  // the lowest 1 of left
```

`x & (0u - x)` keeps only the lowest 1 of a number. Do it only for a slot that is not confirmed, and before the `return`: after a crash there is nobody who could still write it down.
