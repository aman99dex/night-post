# The letter was torn

A message lies in the machine as a row of bytes. Somebody reads a number out of it like this:

```
*reinterpret_cast<const std::uint32_t*>(bytes + 1)
```

It works. It worked for years. But C++ gives no promise for this line. There is no `uint32_t` at that place, only bytes, and the address may not fit the type. When a program does something without a promise, that is called **undefined behaviour**. The compiler may believe that it never happens, and build on that.

The second trouble: one letter was torn on the way. The reader reached past its end and read what lay on the desk behind it.

Repair the class `Reader` in `task.cpp`.

1. `u8`, `u16`, `u32` and `u64` read the next number, big-endian, without `reinterpret_cast`. Build the value from single bytes.
2. When fewer bytes are left than a read needs, it returns 0 (or an empty `std::span`) and `ok()` becomes `false`. Not one byte outside of the packet is touched.
3. After the first such read the reader stays broken. Every later read gives 0 too, even a small one that would still fit. So the caller can read all fields and ask `ok()` once at the end.
4. `bytes(n)` gives the next `n` bytes. The number `n` may come from the letter itself, so it can be any number.

The judge is the compiler. All functions are `constexpr`, and the check runs them **while it compiles**. There, undefined behaviour is not allowed, and the compiler has to refuse it. That is why `std::memcpy` does not work here, although it is a correct way in normal code: it cannot run at compile time.

## Why it matters at work
A feed handler reads millions of messages that other people wrote. A length that is believed without a check is one of the oldest security holes. Being correct can be free: when the four bytes are written out in one line, as in `a << 24 | b << 16 | c << 8 | d`, g++ turns them into one load and one `bswap`. With a loop, g++ 16 still moves byte by byte, so on a hot path people look at the assembly. Running small functions at compile time is a cheap test for undefined behaviour. For the rest, use `-fsanitize=address,undefined` on Linux.
