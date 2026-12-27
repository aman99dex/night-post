The compiler names each field that stops the board, one after the other, and often names the replacement in a note. Every one of the three has a twin that is made for threads.
---
`Rc` and `Arc` are twins, `RefCell` and `Mutex` (or `RwLock`) too. For a single number, look in `std::sync::atomic`. Is "load, add one, store" one step or three?
---
`AtomicU32::fetch_add(1, Ordering::Relaxed)` counts in one step and gives back the number from before. For the table, use two rules: `&T` is `Send` when `T` is `Sync`, and `Mutex<T>` is `Sync` when `T` is `Send`. `Arc<T>` needs a `T` that is both.
