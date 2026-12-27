# The waiting room

A clerk in the waiting room asks every person, again and again: "Has your letter come? Has your letter come?" She asks two million times per second. She is very tired, and no letter has come any faster.

In Python you write `await` and asyncio does the rest. Rust has `async` and `await` too, but no loop inside. Somebody must bring one: usually the crate tokio, today you.

An `async` block makes a `Future`: a value that does nothing until somebody polls it.

```rust
trait Future {
    type Output;
    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output>;
}
```

`poll` never waits. It gives back `Poll::Ready(value)` or `Poll::Pending`. The rule of the game: whoever returns `Pending` must have made sure that the `Waker` in `cx` is rung when it makes sense to ask again. Until then, nobody needs to ask. After `Ready`, a future is not polled again.

`Pin` promises that a future will not move in memory any more. You need two spells only: `pin!(future)` on the stack, and `Box::pin(future)` on the heap. Both are polled with `future.as_mut().poll(&mut cx)`.

Open `task.rs`. It works, and it burns one core while it waits. Mend it in this order:

1. `Letter`: when it returns `Pending`, it keeps a clone of the waker. `deliver` rings it. A letter can be polled again with another waker, and then only the newest one counts.
2. `block_on`: runs one future to its end on this thread. While nothing happens, the thread sleeps (`thread::park`). Its waker ends the sleep (`unpark`). To make a waker, write a type with `impl Wake for ...`, and use `Waker::from(Arc::new(...))`.
3. `Office`: runs many tasks on this one thread until all are done. It polls only the tasks whose waker was rung (and each new task once), and it sleeps when there are none.

Only `std`. Take up to an hour. After this, no async runtime is magic.

## Why it matters at work
This is the heart of tokio, of asyncio and of the event loop in Node: a queue of tasks that are ready, and a bell for each one that waits. If you know it, the strange bugs become plain. A task that never wakes up is a `Pending` without a waker. A server that freezes has a task that does slow work without an `await`, so the loop never gets its turn. "What happens when a future returns Pending?" separates people who use async from people who understand it.
