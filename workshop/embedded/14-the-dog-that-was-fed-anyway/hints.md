Now `watch_alive` throws the report away. What does the program have to remember about each task between two feedings?
---
One flag for each task. A counter of all reports is not enough: the pressure task reports 40 times while the log reports once. And a flag that is never taken back says that the task was alive once, long ago.
---
```c
void watch_tick(void) {
    if (/* one flag is missing */) return;
    /* take all flags back */
    IWDG_KR = FEED;
}
```

If not all have reported yet, leave the flags as they are and look again at the next tick. Three separate `volatile bool` are better than three bits in one number here: `watch_tick` runs in an interrupt, and `alive |= bit` in a task could be torn in the middle.
