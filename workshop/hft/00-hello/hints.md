Small trades are right and big ones are wrong. What is the largest number that fits into 32 bits?
---
The multiplication happens first, with two numbers of 32 bits, and its result has 32 bits too. Only then it is put into 64 bits. What if one of the two were already 64 bits wide?
---
`std::uint64_t{price}` is the price in 64 bits. Use it inside the multiplication.
