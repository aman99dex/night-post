# Build the shelf yourself

This is a long one: plan for an hour. It is the classic C++ interview task: write a small `std::vector` by hand.

The night post stores eggs. The first version of `Shelf` in `task.cpp` already works for `int`, but it treats eggs badly. Do not use `std::vector` inside. The check goes through these steps in order, so take them one at a time.

1. **No thing before its time.** `new T[4]` builds four eggs that nobody ordered. Get raw memory with `std::allocator<T>{}.allocate(n)`, and build a thing in it only when it arrives. An empty shelf builds nothing.
2. **Everything goes away again.** The destructor destroys each thing and gives the memory back.
3. **Moving in.** Add `push_back(T&& thing)`, which copies nothing. When the shelf grows, things are moved to the new place. Growing doubles the room.
4. **Copy and move the shelf.** The rule of five: a copy owns its own things, a move takes the memory and leaves an empty shelf that can still be used.
5. **A broken egg changes nothing.** When a copy throws in the middle of `push_back`, the shelf is exactly as it was before, and no memory is lost. This is called the strong guarantee.
6. `shelf.push_back(shelf[0])` works, also when the shelf has to grow.

Useful, from `<memory>` and `<utility>`:

| Tool | Job |
|---|---|
| `std::construct_at(place, thing)` | builds a thing in raw memory |
| `std::destroy_n(first, n)` | destroys n things, keeps the memory |
| `std::allocator<T>{}.deallocate(place, n)` | gives memory back, `n` as in `allocate` |
| `std::move_if_noexcept(thing)` | moves when moving cannot throw, and copies otherwise |

## Why it matters at work
You will use `std::vector`, not this class. But whoever has built one knows why `noexcept` on a move matters, why memory and objects are two different things, and what "strong guarantee" in a library manual promises. The trick behind the strong guarantee is useful everywhere, also in databases and deployments: prepare the new state on the side, and switch over in one step that cannot fail.
