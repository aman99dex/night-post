# Who checks the checker

The office next door copied your price rules, eight times, and made a different mistake each time. All eight copies pass your tests. So your tests say very little.

Here you write the tests. Open `task.py`. Read `postage.py` next to it, it is correct and you do not change it.

`cost(grams, express=False)` gives the price in pence:

- up to 100 g costs 80, up to 500 g costs 150, up to 2000 g costs 300. A limit belongs to the cheaper class: 100 g costs 80.
- `express=True` adds 200.
- 0 g or less, or more than 2000 g, raises `ValueError`.

`send(letter, crow)` calls `crow.fly(letter)`. When that raises `Fog`, it tries again, three flights at most. It returns the number of flights. When the third flight fails too, the `Fog` reaches the caller. Any other error reaches the caller at once, without a second flight.

Write tests in `task.py` so that:

- they pass for the correct office, also after somebody rewrites its inside without changing what it does;
- at least one of them fails for each of the eight broken copies.

The check runs your tests against all of them. It says what kind of mistake slipped through, not where to look.

## Why it matters at work
A test is worth something only when it can fail. Breaking the code on purpose to see if a test notices is called mutation testing, and tools do it for whole projects. The two habits it teaches are cheap: test at the edges, and test what a function does, not how it does it. `unittest` comes with Python. With `pytest` the same tests run unchanged.
