# Day fifty

A counter in the chip goes up by one every millisecond. It has 32 bits. After 4,294,967,295 it starts again at 0, and that takes 49 days and 17 hours.

Every fiftieth day the pump in the engine room stopped for no reason. For years people wrote "restarted, works" in the book. Juno read the dates in one go and laughed for a whole minute.

`board.h` has two counters: `TIM2_CNT` with 32 bits, one step each millisecond, and `TIM3_CNT` with 16 bits, one step each microsecond. The second one starts again every 65.536 milliseconds.

Repair three functions in `task.c`.

1. `time_is_up(start, wait)` tells if at least `wait` milliseconds have gone by since `start`. `start` is an earlier value of `TIM2_CNT`.
2. `reached(deadline)` tells if the moment `deadline` is here or already behind us. The deadline is never more than 24 days away, in either direction.
3. `short_time_is_up(start, wait)` is the first one again, for `TIM3_CNT` and its 16 bits.

Every function reads its counter once.

## Why it matters at work
In 2015 it was found that a Boeing 787 could lose all its electric power after 248 days without a restart, because a counter of hundredths of a second ran out of its 32 bits. Windows 95 stopped after 49.7 days. The repair is a single subtraction, and "how do you compare two ticks when the counter wraps" is asked in nearly every firmware interview. TCP sequence numbers have the same problem and the same answer.
