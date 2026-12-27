#include <bit>
#include <cstdint>

// An order for our own use. The computer may place the fields as it likes.
struct Add {
    std::uint64_t id;
    char side;
    std::uint32_t quantity;
    char item[8];
    std::uint32_t price;
};

// The same order on the wire: 26 bytes, see the table in task.md.
struct WireAdd {
    char kind;
    std::uint64_t id;
    char side;
    std::uint32_t quantity;
    char item[8];
    std::uint32_t price;
};

// From the wire to us.
Add decode(WireAdd w) {
    Add a{};
    a.id = w.id;
    a.side = w.side;
    a.quantity = w.quantity;
    for (int i = 0; i < 8; ++i) a.item[i] = w.item[i];
    a.price = w.price;
    return a;
}

// From us to the wire.
WireAdd encode(const Add& a) {
    WireAdd w{};
    w.kind = 'A';
    w.id = a.id;
    w.side = a.side;
    w.quantity = a.quantity;
    for (int i = 0; i < 8; ++i) w.item[i] = a.item[i];
    w.price = a.price;
    return w;
}
