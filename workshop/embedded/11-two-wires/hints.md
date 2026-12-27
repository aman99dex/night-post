Begin with the good read. Which bit does `get_byte` send on the ninth beat, and what does the sensor do then? After that, look at `put_byte`: it hears an answer and drops it.
---
Let `put_byte` return `true` when the answer was 0. In `i2c_read_register`, every way out after the first `start` has to pass a `stop`. One line can hold the whole message: `ok = put_byte(...) && put_byte(...)`, and `&&` stops at the first no.
---
The repair goes before the first `start`:

```c
if (!sda_read()) {
    for (int i = 0; i < 9; i++) get_bit();  // lets go of SDA and gives one beat
    stop();
    /* still down? */
}
```

Why nine: at most eight bits of a byte, and then the beat on which the sensor listens. SDA is up there, the sensor takes that as "no" and lets go.
