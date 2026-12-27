Place one `char` first and then a `double`. At which address does the `double` start? How many bytes must be left empty before it?
---
`std::align(align, size, place, space)` from `<memory>` does points 1 and 2 together. It moves `place` forward to the next good address, and it returns `nullptr` when the thing does not fit in `space` bytes. For the destructors, a chain is enough: each entry knows its thing, how to destroy it, and the entry before it.
---
An entry can be `struct Entry { void (*destroy)(void*); void* thing; Entry* before; };`. A lambda that captures nothing fits: `[](void* p) { static_cast<T*>(p)->~T(); }`. In `make`: get the place for the entry first, then build the thing, and only then hang the entry into the chain. `reset` walks the chain from the newest entry, and `~Arena()` calls `reset`.
