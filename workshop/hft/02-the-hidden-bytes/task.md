# Fourteen bytes that nobody sent

The exchange sends every new order down a wire as 26 bytes. The machine on the other side takes 40, reads into the next letter, and believes that somebody wants 1,677,721,600 barrels.

This is the message `add`. All numbers in it are **big-endian**: the most significant byte comes first, as you write numbers on paper.

| Offset | Bytes | Field |
|---|---|---|
| 0 | 1 | `kind`, always `'A'` |
| 1 | 8 | `id` |
| 9 | 1 | `side`, `'B'` for buy or `'S'` for sell |
| 10 | 4 | `quantity` |
| 14 | 8 | `item`, letters, filled up with spaces |
| 22 | 4 | `price` in ticks |

In `task.cpp`, `WireAdd` has the same fields in the same order. Two things are wrong.

1. **Size.** A compiler likes to place an 8 byte number at an address that can be divided by 8, so it leaves empty bytes before it. Make `WireAdd` exactly 26 bytes long, without a gap. `Add` is for our own use and stays as it is.
2. **Order of the bytes.** Your processor is little-endian: it keeps the least significant byte first. Turn the bytes of every number, in `decode` and in `encode`.

`std::byteswap` from `<bit>` turns the bytes of one number. `std::endian::native` tells you what kind of machine this is.

## Why it matters at work
The feeds of real exchanges look like this. Nasdaq ITCH is packed and big-endian, others are little-endian, and the document of the exchange tells you which. Reading a packed struct costs almost nothing, because there is no text to parse. "What is the size of this struct, and why?" is one of the most common first questions in a C++ interview.
