Start with `impl Postage for Parcel`. Write only the methods that are different for a parcel. The finished `price` calls your `extra` by itself.
---
For `total`, replace the fixed type `Letter` by a letter `T` with a promise: `fn total<T: ...>(items: &[T])`. For `mixed_total` there is no `T`: one list holds different types, so its items are `Box<dyn Postage>`.
---
`largest` compares with `>`. The compiler tells you which trait stands for `>`. Take the one it suggests, and nothing more. `Ord` would be too much for `f64`, and `Copy` would shut out every type that owns memory, such as `String`.
