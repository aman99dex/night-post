# The lamp goes out

The till ledger is written by a machine with a lamp in it. When the lamp goes out, the machine stops at once, in the middle of a word or a number. Last week Nell Harrow had 1250 coins. Then the lamp went out, and in the morning the book said 12.

This is what databases use a write-ahead log for. You never change old data in place. You add a record to the end of a file, and only then is the change real. After a crash you read the file from the start, and stop at the first record that is not whole.

Open `task.rs`. `Ledger` keeps names and values in memory and in a file. The interface stays:

- `Ledger::open(path)` reads the file again, or makes a new one.
- `set(name, value)` must have written everything to the file when it returns.
- `get(name)` gives the newest value.

What the check does to you:

1. Names and values may contain anything: `=`, new lines, or nothing at all.
2. It cuts the file after every single byte. When you open it, all complete records must be there, and never a piece of the broken one.
3. After such a crash it writes again, opens again, and wants to see the new record and the old ones.
4. It damages one byte, or adds a row of zeros to the end, as file systems do after a power cut. A wrong value must never come out. It is fine to stop at the damaged record and lose what comes after it.

The format is yours. The file may only grow while the ledger is in use, but `open` may cut off a broken end with `file.set_len`. (Windows refuses that for a file opened with `append(true)`. Open it with `write(true)` then, and `seek` to the end.) `crc32` is given. It turns bytes into a number, and accidental damage to the bytes almost always changes that number. Think about which bytes it must cover.

One thing the check can hardly see: `write_all` gives the bytes to the operating system, and they may wait there. If the power goes, they are gone. `file.sync_data()` returns when the disk has them. It is slow, and without it the promise is not true. Call it.

## Why it matters at work
PostgreSQL, SQLite, Kafka, etcd and Redis (with its append only file) all live on this idea. The questions around it come up in every system design interview: when may you tell the client "saved", what does fsync cost, and how do you batch it? The bug you are mending is real too. A program that accepts a half-written last line as a full one has given many people wrong numbers after a crash, without a single error in the log.
