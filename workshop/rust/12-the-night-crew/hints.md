Jobs have different types, and one queue must hold them all: `type Job = Box<dyn FnOnce() + Send>;`. A channel is a queue on which workers can sleep. There is one receiver and there are many workers, so they have to share it.
---
The workers share an `Arc<Mutex<mpsc::Receiver<Job>>>`. Take care that the guard is gone before the job starts. The workers stop when `recv` gives an `Err`, and that happens when the only sender is dropped. In `drop` you get `&mut self`, so the sender must be something that you can take out: an `Option`.
---
Worker: `let job = queue.lock().unwrap().recv();` then `match job`. Run it with `std::panic::catch_unwind(AssertUnwindSafe(job))`, so that a panic ends there. In `impl Drop for Pool`: `drop(self.queue.take())`, then join every handle, for example with `self.crew.drain(..)`.
