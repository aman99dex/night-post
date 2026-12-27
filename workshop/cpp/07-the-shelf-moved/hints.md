Two empty crates stand side by side at places 0 and 1. After the first is erased, where is the second one? Which place does the loop look at next?
---
For removing, the library has one function that works for a `vector` and for a `map`: `std::erase_if(container, condition)`. For adding, walk by number instead of by reference, and decide **before** the loop where it must stop.
---
`std::erase_if(shelf, [](const Crate& c) { return c.weight == 0; });` does the first one. For the map, the condition gets a pair: `[](const auto& entry) { return entry.second == 0; }`. For the spares: `const std::size_t old_size = shelf.size();`, then count to `old_size`, and copy the crate into a variable of its own before you push it.
