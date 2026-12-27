# One owner

At the front counter, a parcel is handed to the scale and never comes back. The scale thinks the parcel is a gift. The clerk still needs it.

In Python, many names can point to one object, and nobody owns it. In Rust, every value has exactly one owner. Handing a value to a function gives it away: that is a move. If the function should only use it for a moment, you lend it:

```rust
fn read(book: &Book)          // lent, only for looking
fn write_in(book: &mut Book)  // lent, and it may be changed
fn burn(book: Book)           // given away, for good

let mut diary = Book::new();
read(&diary);
write_in(&mut diary);
burn(diary);                  // diary cannot be used after this line
```

Open `task.rs`. The bodies are right. Change how the three functions take the parcel, and how `send` calls the other two:

- `weigh` only looks at the parcel.
- `add_stamp` changes the parcel of the caller.
- `send` takes the parcel for good. It leaves the office.

Some errors point into `check.rs`. That file is right. Read the note at the end of the marked line: it says how the function should take the parcel.

Do not copy the parcel. There is only one, and the scale is not a printing press.

## Why it matters at work
In Python you find out at run time that another function changed your list. In Rust the function's first line tells you: `&` means it looks, `&mut` means it changes, and no `&` means the value is gone. Errors E0382 (used after a move) and E0596 (changed without permission) are the first two walls every Rust beginner meets, and many beginners write `.clone()` until the compiler is quiet. Then the program copies far more than it needs. Interviewers ask what a move is before they ask anything else.
