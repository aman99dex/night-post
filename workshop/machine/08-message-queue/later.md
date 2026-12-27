# The later stages

## Stage 2: Letters that nobody can finish
- `give_back(receipt, delay=0)`: the clerk cannot do it now. The letter is free again after `delay` seconds, in its old place in the row. It returns `True`, or `False` for a worthless receipt.
- `send(body, delay=10)`: the letter is free only after 10 seconds. Its place in the row is still the moment when it was sent.
- `Queue(clock, hold=30, tries=3)`: a letter that was taken 3 times and not done goes to the side shelf, at the moment when it would come back (given back, or `hold` is over). Nobody gets it again. Without `tries` there is no limit.
- `dead()` gives a list with the bodies on the side shelf, in the order in which they came there.
- With 20,000 letters held or delayed, `take` is still quick.

## Stage 3: One after the other
- `send(body, key='Ada')`: letters with the same key are worked on strictly in the order in which they were sent. As long as one of them is taken, delayed or waiting to come back, all later letters with this key are not free.
- When it is done, or goes to the side shelf, the next one with this key can come.
- Different keys do not wait for each other. Letters without a key wait for nobody.
- `take` stays quick when 20,000 letters wait behind one key.

## Stage 4: Clerks who wait
Now many threads send and take. `Queue()` without a clock uses `time.monotonic`.
- `take(wait=2)`: when no letter is free, wait up to 2 seconds for one, then give `None`. It also wakes up for a letter whose hold or delay ends meanwhile, or that becomes free because another one with its key is done.
- Waiting costs nothing. Do not look again and again.
- `close()`: `send` raises `RuntimeError` from now on. `take` still gives the letters that are free, but it does not wait any more, and everybody who waits wakes up at once.
