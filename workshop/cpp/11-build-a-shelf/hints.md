`new T[n]` does two jobs: it gets memory, and it builds n objects. You need the two jobs apart. The things in places `0` to `size_ - 1` exist, and the places after them are only memory.
---
In what order must `push_back` work when the shelf is full? If you first empty the old shelf and then something throws, there is no way back. If you first throw the old memory away, `push_back(shelf[0])` reads a dead egg. Build the complete new shelf first. Which class already cleans up a half-built shelf by itself?
---
Give `Shelf` a private constructor `explicit Shelf(std::size_t room)` that only gets memory. Growing is then: make the new thing as a local copy, make a local `Shelf bigger(...)`, add `std::move_if_noexcept(places_[i])` for each old one, add the new thing, and swap the three members with `bigger`. If something throws, the destructor of `bigger` cleans up. A copy constructor that first calls `Shelf(other.size_)` with `:` gets the same protection.
