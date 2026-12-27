# The key board

Behind the counter of the night post hangs a board with keys: cellar, tower, yard. Two clerks took a key each tonight, and both of them have the tower key. There is only one tower key.

This track is machine coding: you get a small system to build, and the wishes of the customer grow while you work. That is how this kind of interview goes. This first one is short, so that you can see how the stages work. Time box: 15 minutes.

Open `task.py`. **Stage 1** is this:

- `KeyBoard(keys)` gets a list of names, for example `['cellar', 'tower']`. All keys hang on the board.
- `take(key, who)` gives `True` when the key hangs there, and then it is gone. It gives `False` when somebody has it already.
- `bring_back(key)` hangs it on the board again.

When a stage passes, the check reads the next one out. There are 3 stages here and 4 in the later tasks. If you want to know everything first, read `later.md`. In a real interview you would ask.

You may build the inside in any way you like: more classes, functions, data classes. Only the names above are fixed.

## Why it matters at work
"Look first, then act" is two steps, and somebody else can act between them. The same mistake sells one seat twice, uses one voucher twice and starts one job twice.

## What a reviewer looks for
- Is there one place that knows who has which key, or two that can disagree?
- Does a wrong call get a clear error, and does the board stay as it was?
- Is the lock held for the whole decision, and not longer?
