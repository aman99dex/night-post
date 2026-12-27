#include "task.cpp"
#include <array>
#include <bit>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <format>
#include <iostream>
#include <string>
#include <type_traits>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
using Bytes = std::array<unsigned char, 26>;

// Only used when WireAdd has the right size.
template <class Wire>
Wire from(const Bytes& bytes) {
    Wire w;
    std::memcpy(&w, bytes.data(), sizeof bytes);
    return w;
}
void number(const char* field, std::uint64_t got, std::uint64_t want, int bytes) {
    if (got == want) return;
    const bool turned = got == std::byteswap(want) >> (64 - 8 * bytes);
    need(false, std::format("Point 2: decode gave {} = {}, but it should be {}.{}", field, got, want, turned ? " The bytes are in the wrong order." : ""));
}

template <class Wire>
void rest() {
    //            A    id = 258                 S    quantity = 100  item                                    price = 125,000
    Bytes sent = {'A', 0, 0, 0, 0, 0, 0, 1, 2, 'S', 0, 0, 0, 100,   'T', 'A', 'R', ' ', ' ', ' ', ' ', ' ', 0, 1, 0xE8, 0x48};
    Add a = decode(from<Wire>(sent));
    number("id", a.id, 258, 8);
    number("quantity", a.quantity, 100, 4);
    number("price", a.price, 125'000, 4);
    need(a.side == 'S' && std::string(a.item, 8) == "TAR     ", "Point 2: side and item are single letters, not numbers. They have to stay as they are.");

    Bytes big = {'A', 0xF1, 0xE2, 0xD3, 0xC4, 0xB5, 0xA6, 0x97, 0x88, 'B', 0x8A, 0x9B, 0xAC, 0xBD, 'L', 'A', 'M', 'P', ' ', 'O', 'I', 'L', 0xFF, 0xFE, 0xFD, 0xFC};
    a = decode(from<Wire>(big));
    number("id", a.id, 0xF1E2D3C4B5A69788, 8);
    number("quantity", a.quantity, 0x8A9BACBD, 4);
    number("price", a.price, 0xFFFEFDFC, 4);

    for (const Bytes& bytes : {sent, big}) {
        Wire back = encode(decode(from<Wire>(bytes)));
        unsigned char out[26];
        std::memcpy(out, &back, sizeof out);
        for (std::size_t i = 0; i < 26; ++i) {
            need(out[i] == bytes[i], std::format("Point 2: decode is right. encode wrote the byte {:#04x} at offset {}, but it should be {:#04x}. What goes out must have the same order of bytes as what comes in.", out[i], i, bytes[i]));
        }
    }
}

int main() {
    if (sizeof(WireAdd) != 26) {
        std::cout << "Point 1: WireAdd is " << sizeof(WireAdd) << " bytes long, but the message on the wire has 26.\n\n"
                  << "    field     offset now   on the wire\n"
                  << std::format("    id        {:<13}1\n", offsetof(WireAdd, id))
                  << std::format("    side      {:<13}9\n", offsetof(WireAdd, side))
                  << std::format("    quantity  {:<13}10\n", offsetof(WireAdd, quantity))
                  << std::format("    item      {:<13}14\n", offsetof(WireAdd, item))
                  << std::format("    price     {:<13}22", offsetof(WireAdd, price)) << std::endl;
        return 1;
    }
    need(offsetof(WireAdd, id) == 1 && offsetof(WireAdd, side) == 9 && offsetof(WireAdd, quantity) == 10 && offsetof(WireAdd, item) == 14 && offsetof(WireAdd, price) == 22,
         "Point 1: WireAdd has 26 bytes, but its fields are not in the order of the table.");
    need(std::is_trivially_copyable_v<WireAdd>, "WireAdd should stay a plain struct that can be copied byte by byte.");
    need(alignof(Add) == 8, "Add is for our own use. Do not pack it: the processor likes its numbers at good addresses.");
    rest<WireAdd>();
}
