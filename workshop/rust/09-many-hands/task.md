# Many hands

On festival nights eight clerks share one till. Every evening the till is a little short, and every clerk swears they counted right. They did. They counted at the same time.

`thread::spawn` starts a real thread with its own work. Python threads take turns because of the GIL (unless you run the free-threaded build). Rust threads really run at the same moment on different cores. Two tools make sharing possible:

- `Mutex<T>` locks the value in. `lock().unwrap()` waits for its turn and gives a guard. The guard is the key: through it you reach the value, and when the guard is dropped, the lock opens. There is no `unlock()` to forget.
- `Arc<T>` is an `Rc` whose counting is safe between threads. Give each thread its own `Arc::clone`, and all of them reach the same value.

A new thread may live longer than the function that started it. So it cannot borrow local variables. It must own what it uses: `move || ...`.

Open `task.rs`:

- `Till::change` lets `work` decide the new number of coins from the old one. When several clerks do this at the same time, no change may get lost.
- `weigh_all` must start `hands` threads (at least 1) that share the sacks, weigh them, and give back the sum. Weighing is slow, so the hands must really weigh at the same time. No lock may be held during `weigh`.

## Why it matters at work
"Read, think, write" with a gap between is the most common race in backend code: two requests read the same balance, and one of them wins. The Rust compiler rules out data races, which are two threads touching the same memory at once without a lock. It cannot see that your two locks should have been one. The opposite mistake is as common: the lock is held during the slow part, and eight threads are as fast as one. Look at every lock and ask how long the guard lives. In `while let Some(x) = shelf.lock().unwrap().pop() { ... }` it lives until the end of the block.
