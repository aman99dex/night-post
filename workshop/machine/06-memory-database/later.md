# The later stages

## Stage 2: No, wait
- `begin()` opens a transaction, also inside another one, as deep as anybody likes.
- `rollback()` takes back everything since the last `begin()` that is still open, also what an inner transaction had committed there.
- `commit()` closes the last open transaction and keeps its changes. If it was inside another one, the outer one can still take them back.
- Both raise `RuntimeError` when no transaction is open.
- Inside a transaction `get` and `count` see the changes made so far.
- `begin()` must be quick on a slate with 40,000 keys.

## Stage 3: Chalk that fades
- `set(key, value, ttl=5)`: the key is there while less than 5 seconds have passed since then. After that `get`, `delete` and `count` behave as if it had never been written. A `set` without `ttl` makes a key that stays, also if the old one had a deadline. A `ttl` of 0 or less raises `ValueError`.
- `count` is still quick with 40,000 keys that have a deadline.
- A rollback brings an old value back **with its old deadline**. Time is never taken back: if that deadline has passed meanwhile, the key stays gone.

## Stage 4: Six clerks
Six threads use the same slate, each with its own transactions.
- While one thread has a transaction open, nobody else sees any of its changes. The other threads wait until its outermost transaction is closed.
- `commit` and `rollback` close only a transaction of the same thread.
- When the last transaction is closed, by `commit` or by `rollback`, the others go on.
