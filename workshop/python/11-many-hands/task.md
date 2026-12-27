# Many hands

Joss Merrin hired help. "Eight clerks, eight times as fast," he says, tired. Then he looks at the till, and money is missing. The clerk who stamps wax seals got seven helpers, and the seals took just as long as before.

Open `task.py`. Three jobs, three different answers.

1. **`Till.pay(pence)`** is called by many threads at once. `ledger.read()` and `ledger.write(total)` are slow, and another thread can come in between. No payment may be lost.
2. **`ask_all(ask, towns)`** calls `ask(town)` for every town and returns the answers in the order of the towns. `ask` waits for a reply on the line, it does not calculate. Eight calls run at the same time, never more. When one call raises, `ask_all` raises that error.
3. **`seal_all(seal, numbers)`** returns `seal(number)` for every number, in order. `seal` is pure calculation in Python. Use at most 4 workers.

Threads share one interpreter, and its lock, the **GIL**, lets one thread at a time run Python code. A thread that waits (for the network, a disk, `sleep`) gives the GIL away.

The module `concurrent.futures` has what you need for jobs 2 and 3.

## Why it matters at work
"It is slow, add threads" helps when the program waits, and does nothing when it calculates. A separate process has its own interpreter and its own GIL, so it calculates at the same time, but every argument and result has to be sent over. The GIL does not protect your data: it can change hands between a read and a write. Python 3.14 also has a supported build without a GIL (`python3.14t`). There job 3 works with threads too, and job 1 still needs its lock.
