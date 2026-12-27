Go through the table from the top. What is the first register that has to change before any of the others can? And how many bits does pin 5 have in `MODER`?
---
A field of two bits is replaced as the pump speed was: read, clear both bits with `~(3u << (2 * pin))`, put the new value in, write. In `gpio_output` say the level first and make the pin speak after that. For the level, look at `BSRR`: it needs no reading at all.
---
```c
void gpio_write(int pin, bool on) {
    GPIOA->BSRR = on ? 1u << pin : /* the same bit, 16 places higher */;
}
```

And `RCC_AHB1ENR |= 1u;` comes first in both functions that set a pin up. (On the real chip, read `RCC_AHB1ENR` once after that. The clock needs two cycles to arrive.)
