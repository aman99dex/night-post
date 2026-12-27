# The small label

The new label printer has room for only a few letters. It worked all week. Then Zoë came to collect her parcel, and the printer stopped with a scream.

Rust has two kinds of text:

- `String` owns its text, like a Python `str` that you made yourself. It lives in memory of its own.
- `&str` is a view into text that somebody else owns. It is only a place and a length, so it costs nothing to make. This is called a slice. `&[u32]` is the same idea for a list of numbers.

The text is stored as UTF-8. The letter `Z` needs 1 byte, `ë` needs 2, and `李` needs 3. When you write `&name[..3]`, the 3 counts bytes, not letters. If byte 3 is in the middle of a letter, the program panics.

Open `task.rs` and mend four functions:

- `loud(name)`: the name in capital letters. It makes new text, so the return type is not right yet.
- `short(name, max)`: the first `max` letters of the name as a slice. A shorter name stays whole. `short("Zoë Lind", 3)` is `"Zoë"`.
- `street(line)`: the part after the first comma, without spaces around it. Without a comma, the whole line without spaces around it. `street("Agnes, Mill Lane 4, back door")` is `"Mill Lane 4, back door"`.
- `last(weights, n)`: the last `n` weights as a slice. If there are fewer, all of them.

A letter here means a Rust `char`. (Some letters on paper are built from two chars, for example `e` and a loose accent. The printer lives with that.)

## Why it matters at work
Cutting text at a byte number is a classic crash: it passes every test with English names, and the first customer called Zoë takes the service down. The same mistake breaks log lines, database columns and previews of messages in every language that counts bytes, Go and C++ too. Taking `&str` and `&[T]` as arguments, and returning a slice when nothing new is made, is how fast Rust programs avoid copying.
