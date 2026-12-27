Take the rule in the comment at the top, "places 0..used hold a value", and hold each function against it. Which one reads outside of it? Which one breaks it for a moment, while somebody else's code runs? Who forgets the values when the shelf goes away?
---
The other three are in the types, not in the bodies. In `get`, where does `'a` come from? In `get_mut`, what does `&self` allow a caller to do twice? In `unsafe impl<T> Send`, may `T` really be anything?
---
`clear`: remember `used`, set `self.used = 0` first, then drop. If a drop panics, the rest leaks, and that is allowed. `Drop` can call `clear` before it gives the memory back. In the types: let Rust fill in the lifetime of `get`, take `&mut self` in `get_mut`, and promise `Send` only for `T: Send`.
