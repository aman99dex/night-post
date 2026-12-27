# Two jars

The coins of the office live in jars, and every move from one jar to another is noted in the book. Yesterday the lamp went out in the middle of a move. Thirty coins had left one jar and never reached the other. Two clerks also reached into the same jar at the same moment, and now the jar says more than it holds.

Work in `task.py`. There are two jobs.

**1. `SCHEMA`**: the tables must refuse nonsense by themselves, no matter which program writes. The table and column names stay as they are.

- `jar(name, coins)`: a jar has a name, and each name is there once. `coins` is a whole number, never missing, never below 0.
- `move(id, giver, taker, coins)`: `giver` and `taker` are jars that exist. `coins` is a whole number above 0.

**2. `move(db, giver, taker, coins)`**: takes the coins out of one jar, puts them into the other, writes one line into `move`, and commits.

- All of it happens or none of it. If anything goes wrong on the way, the database is as it was before, and no transaction stays open.
- If the move is not possible (not enough coins, no such jar, zero or fewer coins), raise `Refused`.
- Another clerk can work on the same file at any moment, also between two lines of your function. No coin may appear or vanish.

`db` is a normal `sqlite3` connection. Python opens a transaction by itself before the first `INSERT`, `UPDATE` or `DELETE`, and not before a `SELECT`. Foreign keys are switched on for you with `PRAGMA foreign_keys = ON`. SQLite needs that on each connection.

## In PostgreSQL
Foreign keys and types are always strict there. The default level, `READ COMMITTED`, has the same trap with two clerks, and the answer of this exercise works. If you must read first and decide in Python, lock the row with `SELECT ... FOR UPDATE`, or use `SERIALIZABLE` and be ready to try again. PostgreSQL locks single rows, where SQLite locks the whole file for writing. So two moves in opposite directions can wait for each other there, and one of them is stopped with a deadlock error. Always touching the jars in the same order, for example by name, avoids it. After an error inside a transaction, PostgreSQL refuses every further statement until you roll back.

## Why it matters at work
Money, stock, seats, credits: read, decide in the program, write back is the bug behind all of them, and it never shows up on a laptop with one user. The interviewer's question is "what happens if two requests come at once?", and the good answer is one `UPDATE` with a condition, inside one transaction, with a constraint below as the last net.
