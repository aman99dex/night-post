Start with `crc16`. What is the start value? And what does a sum not see that a shift does see?
---
`crc ^= byte << 8` puts the byte into the upper half. The highest bit of 16 is `0x8000`. Look at it **before** the shift, because the shift pushes it out.
---
```c
for (int i = 0; i < 8; i++) {
    bool top = crc & 0x8000;
    crc = (uint16_t)(crc << 1);
    /* one line is missing */
}
```

The `(uint16_t)` matters: C calculates `crc << 1` as an `int`, and bit 16 would stay.
