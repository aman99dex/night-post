In each of the three functions, find the first and the last line that touch a shared variable. No interrupt may come between those two. In `take_job`, the question "is there one" belongs inside as well.
---
A section that ends with `__enable_irq()` switches interrupts on, also for a caller who had them off for a good reason. Ask for the state first, and bring that state back at the end. Look for a `return` in the middle: does it leave the door locked?
---
```c
uint32_t before = __get_PRIMASK();
__disable_irq();
/* copy what you need into local variables */
__set_PRIMASK(before);
```

In `report`, copy three numbers inside and call the radio outside.
