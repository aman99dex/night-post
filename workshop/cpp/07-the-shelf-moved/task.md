# The shelf that moved in the night

The night clerk walks along the shelf and points at each crate. While he walks, somebody pushes the crates together. Now he points at the wrong crate. Later the shelf is full, so they build a longer one next door, carry everything over and burn the old one. He is still pointing at the old one.

All three functions in `task.cpp` change a container while they walk through it. Make them right.

- `remove_empty` removes all crates with weight 0.
- `add_spares` adds one spare for each crate that was heavy at the start.
- `close_quiet_roads` removes all roads with 0 letters.

What stays valid when the container changes:

| Container | After adding | After erasing |
|---|---|---|
| `std::vector` | when it has to grow, **everything** is invalid: iterators, references, pointers. Otherwise everything from the new item to the end | everything from the erased place to the end is invalid |
| `std::map`, `std::set` | everything stays valid | only the erased element is invalid |
| `std::unordered_map` | references stay valid, iterators may not | only the erased element is invalid |

## Why it matters at work
Python stops you with "dictionary changed size during iteration". C++ does not say a word: the program reads old memory and goes on, sometimes for months. Also remember that erasing one item from the middle of a vector moves all items behind it. Erasing in a loop is slow as well as risky, while `std::erase_if` does the whole job in one walk.
