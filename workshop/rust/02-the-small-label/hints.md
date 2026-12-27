`loud` first. The new text lives in `big`, and `big` is gone when the function ends. A slice into it would point at nothing. Return the text itself, not a view.
---
You need the byte where letter number `max` starts. `name.char_indices()` walks over pairs of (byte number, letter). For numbers that must not go below zero, look up `saturating_sub`.
---
`name.char_indices().nth(max)` gives `Some((at, _))` or `None`. With `Some`, cut at `at`. With `None`, the name is short enough. For the street, `line.split_once(',')` gives both parts, or `None`.
