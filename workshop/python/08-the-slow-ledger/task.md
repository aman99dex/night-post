# The slow ledger

Every night the ledger program makes one report from the lines of the day. On a quiet day it is done at once. On the feast day it needs so long that the morning mail has to wait. The last clerk rewrote `seal_number`, because it looks slow. It made no difference.

Open `task.py`. `report(lines)` is correct and slow. Make it fast, and keep every answer the same. **Measure before you change anything:**

```
python -m cProfile -s tottime task.py
```

Run it in your folder. It makes a feast day of its own and prints a table. The column `tottime` is the time spent in a function itself, without the functions it calls. The top rows are where the time goes. Fix the top one, measure again, and repeat until nothing stands out.

There is more than one slow place. The check makes a feast day of 8,000 lines and allows 25 times the processor time of a good version, measured on your computer.

## Why it matters at work
Guesses about slow code are wrong so often that measuring first is a rule. A function that looks heavy may run once, and one short line may run a hundred million times. `cProfile` counts every call, which slows the program down. For a server that is running right now, a sampling profiler such as `py-spy` only looks a few hundred times per second. Python 3.15 brings one with it: `python -m profiling.sampling`.
