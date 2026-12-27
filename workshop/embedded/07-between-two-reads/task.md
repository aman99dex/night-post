# Between two reads

The clock of the engine room has two numbers, `clock_s` for the seconds and `clock_ms` for the milliseconds. An interrupt moves them, 1,000 times a second. The time was 12 seconds and 999 milliseconds. The main program read 12, the interrupt came, and then the main program read 0. The log says that the valve closed almost a second before it opened.

A ring buffer needs no protection, because every index has one owner. Here two values belong together, and `jobs` is changed from both sides. For that there is the **critical section**: a few instructions during which no interrupt can come.

`board.h` has the functions of every ARM Cortex-M chip:

| Call | What it does |
|---|---|
| `__disable_irq()` | no interrupts from here on. One that arrives now waits |
| `__enable_irq()` | interrupts may come, a waiting one comes now |
| `__get_PRIMASK()` | 1 when they are off, 0 when they are on |
| `__set_PRIMASK(x)` | back to a state that `__get_PRIMASK` gave |

Repair the three functions in `task.c`.

1. `read_clock()` returns seconds and milliseconds of the same moment.
2. `take_job()` takes one job if there is one. Interrupts can add a job, and they can also take one.
3. `report()` calls `radio_send(s, ms, jobs)` with three numbers of the same moment. The radio is slow. While it sends, interrupts must be on, or the engine misses its clock.

Your functions are sometimes called by code that has switched interrupts off itself. Then they must still be off when you return.

## Why it matters at work
The same fault has many names: torn read, race condition, check-then-act. In a database you use a transaction, between threads a lock, on a small chip you switch interrupts off. The rules are the same everywhere: put all of it inside, keep it short, leave on every way out, and give back the state that you found. "Why save PRIMASK instead of just enabling interrupts?" is a common interview question.
