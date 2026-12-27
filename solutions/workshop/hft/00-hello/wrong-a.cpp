#include <cstdint>

// Makes the result wide after the multiplication, when the high part is already lost.
std::uint64_t value_of(std::uint32_t price, std::uint32_t quantity) {
    return static_cast<std::uint64_t>(price * quantity);
}
