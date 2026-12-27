#include "task.cpp"
#include <array>
#include <cstdlib>
#include <iostream>
#include <string>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

// Can the compiler run this job from start to end? It refuses undefined behaviour.
template <class Job, int = (Job{}(), 0)>
constexpr bool defined(Job) { return true; }
constexpr bool defined(...) { return false; }

template <class... N>
constexpr std::array<std::byte, sizeof...(N)> row(N... n) { return {static_cast<std::byte>(n)...}; }

constexpr auto letter = row('X', 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0xF7, 0x08, 0xA9, 0xBA, 0xCB, 0xDC, 0xED, 0xFE, 0x2A);
constexpr std::span<const std::byte> all(letter), torn = all.first(3);

int main() {
    // 1: numbers
    need(defined([] { Reader r(letter); r.u8(); return r.u32() + r.u16() + r.u64(); }),
         "Point 1: the compiler refused to run a normal read, one with enough bytes. Something in it has no promise from the language, for example a reinterpret_cast, or it cannot run at compile time, for example std::memcpy.\nBuild each number from single bytes.");
    Reader r(letter);
    need(r.u8() == 'X', "Point 1: u8() should give the first byte.");
    need(r.u32() == 0x01020304, "Point 1: u32() on the bytes 01 02 03 04 should give 0x01020304. The first byte is the most significant.");
    need(r.u16() == 0x0506, "Point 1: u16() on the bytes 05 06 should give 0x0506.");
    need(r.u64() == 0xF708A9BACBDCEDFE, "Point 1: u64() on the bytes f7 08 a9 ba cb dc ed fe should give 0xf708a9bacbdcedfe. Is every byte widened to 64 bits before it is moved?");
    need(r.ok(), "Nothing is missing so far, but ok() says false.");
    need(r.u8() == 0x2A && r.ok(), "The last byte of the packet belongs to the packet. Reading it is allowed.");

    // 2: torn
    need(defined([] { Reader t(torn); t.u32(); return t.ok(); }),
         "Point 2: a packet with 3 bytes was asked for u32(). The compiler saw a read outside of the packet and refused. Count the bytes that are left before you touch them.");
    need(defined([] { Reader t(torn); t.bytes(4); return t.ok(); }),
         "Point 2: a packet with 3 bytes was asked for bytes(4). The compiler saw a step outside of the packet and refused.");
    {
        Reader t(torn);
        need(t.u32() == 0 && !t.ok(), "Point 2: a packet with 3 bytes was asked for u32(). That should give 0, and ok() should be false.");
        Reader empty(all.first(0));
        need(empty.ok(), "Point 2: an empty packet is fine as long as nobody reads from it.");
        need(empty.u8() == 0 && !empty.ok(), "Point 2: u8() on an empty packet should give 0, and ok() should be false.");
        Reader half(all.first(7));
        need(half.u32() == 0x58010203 && half.u32() == 0 && !half.ok(), "Point 2: from 7 bytes the first u32() is good. The second one has only 3 bytes left.");
    }

    // 3: stays broken
    {
        Reader t(torn);
        t.u32();
        need(t.u8() == 0 && !t.ok(), "Point 3: after a read that did not fit, a smaller one was asked. It gave a byte from the middle of a torn letter. Once broken, the reader stays broken.");
        need(t.u16() == 0 && t.bytes(1).empty() && t.bytes(0).empty() && !t.ok(), "Point 3: once broken, the reader stays broken, for numbers and for bytes(n).");
    }

    // 4: any n
    {
        Reader t(letter);
        t.u8();
        auto two = t.bytes(2);
        need(two.size() == 2 && two.data() == letter.data() + 1, "Point 4: bytes(2) should give the next 2 bytes of the packet.");
        need(t.u8() == 3, "Point 4: after bytes(2), the reader should go on behind those 2 bytes.");
        need(t.bytes(0).empty() && t.ok(), "Point 4: bytes(0) is allowed and gives nothing.");
        need(t.bytes(12).size() == 12 && t.ok(), "Point 4: all the bytes that are left may be taken at once.");
    }
    for (std::size_t n : {std::size_t{16}, SIZE_MAX, SIZE_MAX - 1, SIZE_MAX / 2}) {
        Reader t(letter);
        t.u32();
        auto got = t.bytes(n);
        need(got.empty() && !t.ok(), "Point 4: 12 bytes are left, and the letter says that " + std::to_string(n) + " bytes follow. The reader believed it.\nAdding a very big number to the place runs over the end of std::size_t and becomes small again. Compare n with what is left.");
    }
}
