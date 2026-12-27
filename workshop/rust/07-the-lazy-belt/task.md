# The lazy belt

The belt in the packing room moves only when somebody at the end takes a letter. Nobody at the end, no movement. New clerks wait beside it for an hour before somebody tells them.

A Rust iterator works like a Python generator: it does nothing until somebody asks for the next item. `map` and `filter` only describe the work. A `for` loop, `collect()`, `sum()`, `find()` and `for_each()` ask.

You can make an iterator yourself. Write one method, `next`, and all the others come for free:

```rust
struct CountDown(u32);

impl Iterator for CountDown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.0 == 0 { return None; }   // None: the belt is empty
        self.0 -= 1;
        Some(self.0)
    }
}
```

Open `task.rs`. Three things are wrong with the belt:

- `stamp_all` should stamp every letter. It stamps none.
- `first_heavy` gives the first weight above the limit. It may not take one letter more than it needs: tonight the belt has no end.
- `Bundles` ties letters into bundles of `size`. The last bundle may be smaller. When the belt is empty, it ends. It may take only as many letters as one bundle needs, and only when somebody asks for a bundle. `size` is at least 1.

## Why it matters at work
This is how you read a file of 200 GB on a machine with 8 GB, page through an API, or write rows to a database 500 at a time: one bundle in memory, never everything. The bugs are the same in Python: a `map()` that nobody reads, and a `list(...)` around something endless. The Rust compiler removes most of the cost, and a chain of `filter` and `map` usually becomes one plain loop.
