# Six loose boards

Behind the counter is a shelf that somebody built by hand, with `unsafe`. It holds a fixed number of things and never asks for more memory. It looks well made, and has passed every review. Six boards are loose.

`unsafe` does not switch the borrow checker off. It allows a few more things, above all following a raw pointer (`*mut T`), and it says: here the compiler cannot check, so I did. A safe function around unsafe code makes a strong promise: **no matter how a caller uses it from safe code, nothing undefined can happen.** If a caller can break memory without writing `unsafe`, the bug is in the shelf, not in the caller.

Useful facts:

- `places.add(i).write(x)` puts a value there without dropping what was there. `.read()` copies the value out, and the place then counts as empty.
- `std::ptr::drop_in_place(p)` drops the value behind a pointer. Doing that twice for one value is undefined behaviour. Never doing it is only a leak: not nice, but safe.
- A `drop` written by the user of your shelf can panic. Then your function ends in the middle, and the shelf is still there.
- A lifetime that appears only in the return type can be anything the caller wants, even `'static`.
- `unsafe impl Send` is a promise about every `T` you allow.

Open `task.rs`. Read every line and ask: who could break this from outside? The test names tell you which promises are broken. Mend them inside the shelf. Keep the raw pointer and keep all names. The argument types and return types may become stricter. Write a line `// SAFETY:` above each `unsafe` that says why it is right, as in real projects.

The last test starts `rustc` on small programs that must not compile. Give it a few seconds.

## Why it matters at work
`Vec`, `Arc`, every binding to a C library and every fast queue are safe wrappers around unsafe code. The security advisories for published crates are full of holes like these: a missing `T: Send`, a panic in the middle of a function, a lifetime that is too free. In a review, you do not ask "does the test pass?" but "which promise does this line rely on, and who keeps it?". For your own unsafe code there is a tool that finds many such bugs while the tests run: Miri, `cargo +nightly miri test`. It is not needed here.
