# The key that was melted twice

The locksmith gives out keys by number. When a key is not needed any more, he melts it. Last night he burned his fingers: he was asked to melt a key that was already gone.

`Key` looks after one key. `KeyRing` holds two of them, a name and some notes. Fix both classes in `task.cpp`.

1. **`Key` needs all five.** It has a destructor, so the copies and moves that C++ writes for you are wrong: they copy only the number. Write
   - the copy constructor `Key(const Key& other)`: the new object gets its own new key for the same door,
   - the copy assignment `Key& operator=(const Key& other)`: the old key is melted, a new one is cut. `key = key;` must be safe,
   - the move constructor `Key(Key&& other) noexcept`: takes the number away from the other. No new key is cut. The other has number `0` after that,
   - the move assignment `Key& operator=(Key&& other) noexcept`.
2. **`KeyRing` needs none.** Every member already knows how to copy, move and clean up itself. Remove what somebody wrote by hand and got wrong.

`noexcept` is a promise that the function never throws. `Key&&` is a reference to an object that nobody needs any more, so you may take things out of it.

## Why it matters at work
This is the rule of zero and five. A class that holds a raw thing (a socket, a file number, a C pointer) writes all five functions, or forbids copying. Every other class writes none and lets its members do the work. Almost all your classes should be of the second kind. A copy constructor by hand is a trap: when someone adds a member later, the copy silently forgets it.
