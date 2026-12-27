Do the calculation in a wider type and come back at the end. How many bits can the product of two 32-bit numbers need? What do you have to write so that C really multiplies in that type?
---
`(int64_t)a * b` is exact. It counts steps that are 65536 times too small, so it has to be divided by 65536. Shifting right by 16 always rounds down. Add half a step before the shift. For the division, make `a` larger first: `(int64_t)a * 65536 / b`.
---
Both functions end in the same way, so write one helper:

```c
static q16_t fit(int64_t x) {
    if (x > Q16_MAX) return Q16_MAX;
    /* and the other side */
    return (q16_t)x;
}
```

`(int64_t)a * b` and `(int64_t)(a * b)` are different. The second one multiplies in 32 bits and converts the damage.
