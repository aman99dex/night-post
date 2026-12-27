What stops the compiler from running `crc32` itself? It reads and changes two global variables. What would `crc32` look like if the table were a constant?
---
Let `make_table` build a local `std::array` and **return** it. Then one line can make the constant out of it. After that, `crc32` has nothing left that needs the running program.
---
`constexpr std::array<std::uint32_t, 256> make_table()` with a local `std::array<std::uint32_t, 256> made{};`, and below it `constexpr auto table = make_table();`. Then put `constexpr` in front of `crc32` and `road`, and throw `std::out_of_range("...")` in `road`.
