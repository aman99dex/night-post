# A window into someone else's letter

A `std::string` owns its text. A `std::string_view` is only a small window: a pointer and a length. It is cheap, because it copies nothing. But when the text behind it goes away, the window still looks at the same place, and something else may be there.

`task.cpp` uses each of the two where the other one belongs. Fix it.

- `trim` only looks at a part of a text that somebody else has. It must work **without making any new text**: take a `std::string_view` and return one.
- `loud` makes a new text. Somebody has to own it after the function ends.
- `TownList` remembers towns long after the caller has reused its own memory.

The rule in one line: take a `string_view` to read, return a `string_view` only into something that lives longer than the call, and store a `string`.

New if you come from Python: there, a slice keeps the text alive. Here nobody does. The program may even look right on your computer and fail on another one.

## Why it matters at work
A `string_view` to dead memory is one of the most common bugs in modern C++. It shows up as strange letters in a log, or as part of another customer's data in an answer. The same rule holds for `std::span`, for references and for iterators: they borrow. On Linux, `-fsanitize=address` finds this in seconds. The `g++` on Windows has no such tool, so the check fills dead memory with `#` signs.
