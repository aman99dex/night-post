# The table that was ready before dawn

Every letter gets a seal: a checksum called CRC-32. For that, the clerk needs a table with 256 numbers. He writes the table when the first letter arrives, and the first customer waits. When two customers come at the same moment, two clerks write on the same table.

The numbers never change. The compiler can work them out, so that the table is already inside the finished program. Change `task.cpp`.

1. `table` is a `constexpr` variable, filled by a `constexpr` function. The flag `table_ready` goes away.
2. `crc32` works at compile time **and** at run time.
3. `road(n)` works at compile time too. A number that is not 1 to 99 throws `std::out_of_range`. While compiling, a `throw` becomes a compiler error, so a wrong constant can never ship.

The words:

| Word | Meaning |
|---|---|
| `constexpr int days = 7 * 4;` | worked out by the compiler, never changes |
| `constexpr int f(int x)` | **may** run in the compiler, when all inputs are known there |
| `consteval int f(int x)` | runs **only** in the compiler |

A function that runs in the compiler cannot touch global variables that change.

## Why it matters at work
Data that is worked out by the compiler needs no start-up time, no flag, no lock and no test for "is it ready yet". It also moves mistakes forward: a wrong route table or a bad unit stops the build and not the service. Real CRC and hash libraries, and `std::format` with its checked format texts, are built this way.
