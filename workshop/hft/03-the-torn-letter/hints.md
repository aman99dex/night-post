`packet_[at_]` is one byte, and reading a byte is always allowed inside of the packet. The bytes `01 02` mean 1 * 256 + 2. How does this go on with a third byte?
---
Start with 0. For each byte: move the value 8 bits to the left and put the byte into the free place. Every read, for numbers and for `bytes`, first has to ask the same question: are n bytes left? Give that question one function of its own.
---
A function `take(n)` does all the careful work: `if (n > packet_.size() - at_) { broken_ = true; }`, `if (broken_) return {};`, and otherwise it returns `packet_.subspan(at_, n)` and moves on. The difference never runs under zero, because `at_` is never greater than the size. Then `number<T>()` is a loop over `take(sizeof(T))`. Do the sum in a `std::uint64_t`.
