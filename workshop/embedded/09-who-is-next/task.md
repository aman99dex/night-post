# Who is next

Three things have to happen in the engine room, again and again: look at the pressure every 10 milliseconds, oil the pump every 25, write the log every 100. There is one chip, no operating system, and Juno, who wants the chip to sleep whenever it can. "If I may, it may."

Some of the work takes longer than a millisecond. The old loop asked "is the time divisible by 10" and was sometimes busy at exactly that moment. Then the pressure was not looked at. Nobody noticed for a week.

Write the heart of a small scheduler, `sched_step(tasks, count)`, in `task.c`. The board calls it in a loop. `millis()` gives the time.

1. A task is due when the time has reached its `next`. The board has filled in the first `next` of every task.
2. Run **one** due task: the first in the table. The table begins with the most important. Then return 0, and the board calls you again at once.
3. If nothing is due, return the number of milliseconds until the next task is due. The chip sleeps that long.
4. A task keeps its rhythm. If the pressure is due at 10, 20 and 30 but runs at 13, the next time is still 20.
5. If the chip was busy so long that a task missed some of its times, it runs once and the missed times are dropped. Reading the pressure 35 times in a row helps nobody.
6. The time starts again at 0 after 49.7 days.

## Why it matters at work
Most small firmware has no operating system. It has this loop, and it is called a cooperative scheduler: each task must return quickly, because nobody can interrupt it. Rules 4 and 5 are the difference between "every 10 ms" and "10 ms after the last one", and they come back in cron jobs, game loops and `setInterval`. JavaScript's event loop is a relative.
