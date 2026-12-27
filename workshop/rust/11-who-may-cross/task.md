# Who may cross

There is one board in the hall. Until now one clerk used it. From tonight every clerk stands in front of it at the same moment, and the compiler stands at the door and checks papers.

Two marks on a type decide who may cross to another thread:

- **`Send`**: a value of this type may move to another thread.
- **`Sync`**: many threads may look at one value at the same time. In exact words: `T` is `Sync` when `&T` is `Send`.

You do not write these marks. The compiler works them out from the fields. One field without the mark, and the whole struct loses it. `Rc` counts without protection, so it has neither. `Cell` and `RefCell` change a value through a shared `&`, also without protection, so they are not `Sync`.

Open `task.rs`.

1. Make `Board` cross. The methods keep their names, their arguments (`&self`) and what they return. `visit` counts one visit and returns its number: no two visitors may get the same one. You need no `unsafe`. With `unsafe impl Sync` the compiler believes you, and the bug stays.
2. Then fill in `TABLE`. For each type: is it `Send`, is it `Sync`? Now it says `true` everywhere. Think first, then let the check tell you.

## Why it matters at work
Other languages find out in production that a harmless looking object was not safe to share. Python's GIL hides much of this, and the free-threaded build of Python brings it back. In Rust, "is this thread-safe?" is a question to the compiler. Errors such as `Rc<...> cannot be sent between threads safely` appear all the time in async code, because a runtime with many threads, such as tokio, may move a task to another thread at every `.await`. Being able to explain why `MutexGuard` is not `Send`, and why `Arc<Cell<u32>>` helps nobody, is a good way to show an interviewer that you have understood it and not memorised it.
