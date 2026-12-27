# The dog that was fed anyway

There is a small counter in the chip that runs down on its own clock. When it reaches 0, the chip restarts. A healthy program sets it back in time, again and again. This is a **watchdog**, and setting it back is called feeding it. When the program hangs, nobody feeds the dog, the dog bites, and the program starts afresh.

Last night the task that writes the log hung for six hours. The dog did not bite. Somebody feeds it from the timer interrupt, and the timer interrupt runs always, also when everything else is dead.

Three tasks run in the engine room: `PRESSURE` every 10 milliseconds, `OIL` every 250, `LOG` every 400. Each calls `watch_alive` with its name whenever it has done a round. The timer calls `watch_tick` every 100 milliseconds. The dog waits for 1 second. (On the real chip its clock is rough. The 32 kHz can be 17 or 47, so people leave plenty of room.)

`watch_start` in `task.c` is right. Read it once, it shows how such a register is protected with keys. Then repair the other two.

1. `watch_tick` feeds the dog only when **all three** tasks have reported since the last time it was fed.
2. As long as all three work, the dog must never bite.
3. When any of the three hangs, or never starts, the dog must bite soon.

## Why it matters at work
The watchdog asks one question: is the program still doing its work? A program that answers "the timer still runs" answers another question. The health checks of servers have exactly this fault: `/health` returns 200 from a thread that does nothing else, while all the workers wait for a dead database. In an interview, never say only "I feed the watchdog in the main loop". Say what has to be true before it is fed.
