The check shows where each field lies now. `id` starts at 8 and not at 1, so 7 bytes are empty before it. Where are the others, and why are there some at the end too?
---
Reordering the fields does not help, because the wire decides the order. The compiler has to be told to leave no gaps. g++ and clang write `struct [[gnu::packed]] Name`. Then think of the numbers: 100 came in as the bytes `0, 0, 0, 100`. What does a processor make of them that reads the first byte as the smallest?
---
One small helper does it in both directions: `template <class T> T turn(T v)` returns `std::byteswap(v)` when `std::endian::native == std::endian::little`, and `v` when not. Use it for `id`, `quantity` and `price` in both functions. Take `v` by value: a reference to a field of a packed struct is not allowed.
