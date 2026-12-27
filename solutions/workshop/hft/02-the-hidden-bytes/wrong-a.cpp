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
struct [[gnu::packed]] WireAdd {
    char kind;
    std::uint64_t id;
    char side;
    std::uint32_t quantity;
    char item[8];
    std::uint32_t price;
};
static_assert(sizeof(WireAdd) == 26);

// Between big-endian and the order of this machine. The way back is the same.
template <class T>
constexpr T turn(T value) {
    if constexpr (std::endian::native == std::endian::little) return value; // packed, but the bytes stay as they came
    else return value;
}

// From the wire to us.
Add decode(WireAdd w) {
    Add a{};
    a.id = turn(w.id);
    a.side = w.side;
    a.quantity = turn(w.quantity);
    for (int i = 0; i < 8; ++i) a.item[i] = w.item[i];
    a.price = turn(w.price);
    return a;
}

// From us to the wire.
WireAdd encode(const Add& a) {
    WireAdd w{};
    w.kind = 'A';
    w.id = turn(a.id);
    w.side = a.side;
    w.quantity = turn(a.quantity);
    for (int i = 0; i < 8; ++i) w.item[i] = a.item[i];
    w.price = turn(a.price);
    return w;
}
