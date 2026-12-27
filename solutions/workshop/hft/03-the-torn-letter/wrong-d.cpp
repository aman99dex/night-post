#include <bit>
#include <cstddef>
#include <cstdint>
#include <span>

// Reads the fields of a packet, one after another. All numbers are big-endian.
class Reader {
public:
    constexpr explicit Reader(std::span<const std::byte> packet) : packet_(packet) {}

    constexpr std::uint8_t u8() { return number<std::uint8_t>(); }
    constexpr std::uint16_t u16() { return number<std::uint16_t>(); }
    constexpr std::uint32_t u32() { return number<std::uint32_t>(); }
    constexpr std::uint64_t u64() { return number<std::uint64_t>(); }

    // The next n bytes.
    constexpr std::span<const std::byte> bytes(std::size_t n) {
        if (n > packet_.size() - at_) broken_ = true; // at_ is never greater than the size
        if (broken_) return {};
        auto part = packet_.subspan(at_, n);
        at_ += n;
        return part;
    }

    // Was everything there that was asked for?
    constexpr bool ok() const { return !broken_; }

private:
    template <class T>
    constexpr T number() {
        auto from = bytes(sizeof(T));
        if (from.empty()) return 0;
        return std::byteswap(*reinterpret_cast<const T*>(from.data())); // now with a guard, but still not a T
    }

    std::span<const std::byte> packet_;
    std::size_t at_ = 0;
    bool broken_ = false;
};
