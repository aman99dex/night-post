# The copy got the stamp

The stamp clerk works hard all night. In the morning no letter has a stamp. She stamped copies, and the copies went into the fire.

Fix the three functions in `task.cpp`.

- `stamp` puts a stamp on the letter it is given.
- `soak` makes every letter in the bag heavier.
- `total_weight` only reads the bag. It must not copy a single letter, and it must accept a bag that nobody may change (a `const` bag).

New if you come from Python: there, a function always gets the same object that you passed. In C++ the type decides.

| You write | The function gets |
|---|---|
| `Lamp lamp` | its own copy |
| `Lamp& lamp` | the original, and may change it |
| `const Lamp& lamp` | the original, to read only |

A loop follows the same rule. `for (auto x : row)` makes a copy of each item.

## Why it matters at work
Forgotten `&` signs are behind two common problems. One is a change that disappears without an error. The other is a slow service: a function that copies 50,000 records only to read them looks harmless in a review. The usual habit is `const T&` for reading big things, `T&` for changing them, and plain `T` for small things like `int`.
