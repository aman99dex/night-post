#include <cstdint>

// The value of a trade in coins.
std::uint64_t value_of(std::uint32_t price, std::uint32_t quantity) {
    return std::uint64_t{price} * quantity;
}
