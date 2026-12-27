The room for all things can be a member of the pool: an array of `N` places. A place is not a `T`. It is only `sizeof(T)` bytes at an address that fits `T`. Which keyword gives an array of bytes a stricter alignment?
---
A place holds a thing or nothing. When it holds nothing, it can hold a pointer to the next free place. So all free places form a chain, and the pool only knows the first one. Taking and giving back both happen at the front of the chain. This gives you point 3 for nothing.
---
```
union Place {
    Place* next;
    alignas(T) std::byte room[sizeof(T)];
};
```
`new (place->room) T(...)` builds a thing in a place, and `thing->~T()` destroys it. Building writes over `next`, so read it before. When the constructor throws, the place has to go back into the chain. The way from the thing to its place is `std::launder(reinterpret_cast<Place*>(thing))`: the same address, seen as a place again.
