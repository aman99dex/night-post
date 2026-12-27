The struct remembers only the last level. To say "20 milliseconds without a break" you have to know when the last change was.
---
Keep three things: the level that you have accepted, the level that you saw last, and the time when that last level began. When the level you see changes, start the time again. When it has stayed for 20 milliseconds and is different from the accepted one, accept it, and only then return an event.
---
```c
if (low != b->seen) {
    b->seen = low;
    b->since = now_ms;
}
if (/* the seen level is news */ && now_ms - b->since >= 20) {
    /* accept it, and say so */
}
return NOTHING;
```

`now_ms - b->since` is right even when the counter starts again, as in the exercise before.
