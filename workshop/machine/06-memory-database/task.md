# The slate

Behind the counter hangs a slate. The clerks write on it what is true right now: which cart is where, who pays, which road is closed. Sometimes they write three lines and then say "no, wait". Then somebody wipes the wrong line. The night post wants a slate that can take things back.

Time box: 90 minutes. Open `task.py`. **Stage 1**:

- `Store(clock)`. `clock()` gives the time in seconds and never goes back. You need it from stage 3 on.
- `set(key, value)` writes, and replaces an old value. Keys and values are texts or numbers.
- `get(key)` gives the value, or `None`.
- `delete(key)` gives `True`, or `False` when there was no such key.
- `count(value)` gives the number of keys that hold this value now. It is asked as often as `get`, on a slate with 40,000 keys. It must be as quick.

Stages 2 to 4 open one by one, when the stage before passes. This one has a reputation: every stage is easy alone, and hard for a design that did not expect it.

## Why it matters at work
In one evening you build small versions of things you use every day: a secondary index (`count`), an undo log (nested transactions, `SAVEPOINT` in SQL), expiry as in Redis, and isolation. After this you know why a database keeps the old value when you change a row, and why a long transaction makes everybody else wait.

## What a reviewer looks for
- There is one method that changes the data, and the counts, the undo log and the deadlines all hang on it. Nothing can forget one of them.
- `begin` costs nothing. A transaction pays for what it changes, not for what exists.
- A commit inside another transaction is only a promise. You can say why.
- Expired keys disappear from every answer, not only from `get`, and nobody walks through all keys to find them.
- You can name the isolation level you built, what it costs, and what you would do to let readers go on while somebody writes.
- The tests you would write first: undo of a delete, undo of a key that was new, a deadline that passes inside a transaction.
