# The bell nobody heard

The engine room has a bell. When it rings, the chip stops whatever it does, runs `bell_isr`, and goes on. That is an **interrupt**, and a function that runs this way is an interrupt service routine, an ISR.

The main program waits for the bell in a loop. It worked in the workshop. Then Juno switched on the optimiser, `-O2`, as firmware for real pumps does. The bell rang, `bell_isr` ran, the flag was set, and the main program went on waiting. It waits still.

The compiler is not broken. It read the loop, saw that nothing in it changes `rung`, and looked at the flag only once. Nobody told it that somebody else can change it.

Open `task.c`. The logic is right. Repair what the compiler does not know.

1. `wait_for_bell` returns soon after the bell has rung, and never before.
2. `wait_for_steam` returns when the lowest bit of the register `STEAM` becomes 1. The boiler sets it, not your program.
3. `whistle` writes 1 to the register `VALVE` and then 0. The whistle needs both. At the moment the compiler thinks that only the last one matters.

Do not make the compiler slower (`-O0`), and do not add waiting loops.

## Why it matters at work
"It works in debug and hangs in release" is the oldest story in firmware, and the first question in most embedded interviews is what `volatile` means. It says: every read and every write in my code really happens, in this order, because something outside this code can see it or change it. You need it for registers and for variables shared with an interrupt.

It does **not** make anything atomic, and between threads on a computer with several cores it is the wrong tool. There you use atomics and locks.
