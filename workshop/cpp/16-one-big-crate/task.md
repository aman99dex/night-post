# One big crate for the night

For every small thing, the clerk walks to the store, asks for a box, signs for it and brings it back later. A thousand things, two thousand walks. One night he takes a single big crate. He puts things in from left to right, and in the morning he tips the whole crate out.

This is an arena, also called a bump allocator. The one in `task.cpp` works by luck. Make it honest. Plan for 30 to 45 minutes.

1. **Alignment.** The address must be a multiple of `align`. A `double` wants 8. Some types want 64 or more, and the big crate itself does not have to start at such an address.
2. **Size.** When the thing does not fit, throw `std::bad_alloc` and change nothing. Be careful with very big sizes: `used_ + size` can run over the end of `std::size_t` and become small again.
3. **Destructors.** `reset()` and the end of the arena destroy everything that `make` has built, the last one first. If a constructor throws, that thing was never built and must not be destroyed.
4. **Few walks.** A thousand things may not cost more than two requests to the normal memory. So the list of things to destroy belongs into the arena too. A type like `int` has nothing to destroy and needs no entry: ask `std::is_trivially_destructible_v<T>`.

`new (place) T(...)` is called placement new. It gets no memory, it only builds a `T` at that place. Its counterpart is `thing->~T()`.

## Why it matters at work
Servers use arenas for everything that lives as long as one request: Protocol Buffers has them, web servers have them, compilers and game engines live from them. Asking is one addition, giving back is free, and neighbours in time are neighbours in memory. The standard has `std::pmr::monotonic_buffer_resource`, which does points 1 and 2 (and gets another crate when one is full), but it never calls a destructor for you. The price is that no single thing can leave early.
