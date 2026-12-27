When you write a destructor and nothing else, `Key b = a;` copies the number. Now two objects believe they own the same key. What do both do at the end?
---
A copy asks the locksmith for a new key: `Locksmith::cut(other.door())`. A move takes the number and leaves `0` behind, because number 0 is ignored when it is melted. For the assignment, first think about what happens to the key that this object already has.
---
`std::exchange(other.number_, 0)` returns the old number and puts 0 in its place. A short and safe copy assignment makes a temporary copy first and swaps: `Key fresh(other); std::swap(number_, fresh.number_); return *this;`. For `KeyRing`, delete the copy constructor and the destructor and write nothing new.
