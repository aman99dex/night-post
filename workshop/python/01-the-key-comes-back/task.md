# The key comes back

Nell Harrow lends out keys, kindly. Last night a clerk dropped a box, ran away, and the key was gone with him. In the morning the wall page was half written too, by the same clerk.

Open `task.py`. Both functions there work, as long as nothing goes wrong. Make them safe with `try`, `except` and `finally`.

`borrowed(board, name)` lends one key for the length of a `with` block:

- `board.take(name)` gives the key, `board.hang(name)` puts it back.
- The key is put back after the block, also when the block fails.
- The error of the block still reaches the caller.
- If `take` itself fails, nothing was borrowed, so nothing is put back.

`new_page(path)` gives a file to write to:

- When the block ends well, the file at `path` has the new text.
- When the block fails, the old page is still there, unharmed, and no half-written file is left in the folder.
- Whoever reads `path` while the block is still writing sees the old page.

Two tools you need: `os.replace(new, old)` puts one file in the place of another in a single move, and `os.remove(path)` deletes a file. Windows does neither while the file is open.

## Why it matters at work
Locks, database transactions, connections and temporary files all need the same promise: what was opened is closed, on every way out. `with` is where Python keeps that promise. The second function is the usual way to replace a settings file, so that a program that crashes never leaves half of it behind. (Against a power cut you also need `os.fsync` before the replace.)
