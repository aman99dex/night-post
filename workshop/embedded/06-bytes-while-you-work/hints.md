Give each side its own index. The interrupt is the only one who changes `head`, the main program is the only one who changes `tail`. Both may look at the other's. How can you see from the two of them that the ring is empty?
---
Empty is `head == tail`. If all 64 places were used, that would look the same as full. The usual way out is to leave one place free: the ring is full when the place after `head` is `tail`. A counter of the bytes looks nicer, but both sides would change it, and `count--` is three instructions with room for an interrupt in between.
---
The order inside each function matters. The interrupt first stores the byte and then moves `head`. `uart_get` first copies the byte and then moves `tail`. Moving an index is a promise to the other side: this place is ready, or this place is free. Everything that both sides use is `volatile`, the array too. Otherwise the compiler may look only once, or swap the two lines.

```c
bool uart_get(uint8_t *out) {
    if (/* empty */) return false;
    /* copy the byte */
    /* and only now: this place is free */
    return true;
}
```
