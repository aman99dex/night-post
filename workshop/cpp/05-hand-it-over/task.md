# Do not build a second crate

The carter has a strange way to load a crate. He builds an exact copy of it on the cart, item by item, and then burns the original. The road takes all day.

Nobody needs the originals after loading. Change `task.cpp` so that no crate is copied when it can be handed over.

- `load`: 0 copies when the caller hands over a crate with `std::move`. When the caller keeps the crate, 1 copy is right.
- `unload`: 0 copies.
- `only_heavy`: 0 copies.
- The weight of the cart must stay right.

New if you come from Python: `std::move(x)` moves nothing by itself. It only says "I do not need the content of `x` any more". Then the next constructor or assignment may take the content out. After that, `x` still exists, but you should not expect anything useful in it.

Something that is `const` cannot be emptied. A `std::move` on it compiles and silently makes a copy.

## Why it matters at work
Moving a `std::string` or `std::vector` costs the same few machine steps for 10 bytes and for 10 megabytes. Copying does not. A common habit for functions that keep what they get is: take the parameter by value, then `std::move` it into its place. And never write `return std::move(local);`, because the compiler usually builds a local result directly in the caller's place, and moves it by itself when it cannot. The extra `move` prevents the better of the two.
