Put the times of the pressure task on paper: 10, 20, 30. Now an oil change begins at 19 and takes 4 milliseconds. What does the old loop do at 20? What should happen at 23, and when is the next look after that?
---
Do not calculate the next time from now. Calculate it from the old `next`: add the period. If that is still in the past, add it again, until it lies in the future. The question "is it due" is the one from day fifty: `(int32_t)(now - next) >= 0`.
---
```c
for (int i = 0; i < count; i++) {
    int32_t late = (int32_t)(now - tasks[i].next);
    if (late >= 0) {
        /* move next forward, past now */
        tasks[i].run();
        return 0;
    }
    /* not due: -late is how long it still has. Remember the smallest */
}
```
