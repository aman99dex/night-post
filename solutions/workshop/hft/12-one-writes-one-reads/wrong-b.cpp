#include "two.h"
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <optional>

// A ring between one thread that writes and one thread that reads.
template <class T, std::size_t Size>
class Ring {
    static_assert(Size > 0 && (Size & (Size - 1)) == 0, "Size is a power of two, so that % is cheap");

public:
    // Only the writer calls this. False when there is no room.
    bool push(const T& letter) {
        const std::uint64_t at = written_.load(std::memory_order_relaxed);
        if (at - taken_.load(std::memory_order_acquire) == Size) return false; // right, but asks every time
        places_[at % Size].write(letter);
        written_.store(at + 1, std::memory_order_release); // the letter goes along with the number
        return true;
    }

    // Only the reader calls this. Nothing when the ring is empty.
    std::optional<T> pop() {
        const std::uint64_t at = taken_.load(std::memory_order_relaxed);
        if (at == written_.load(std::memory_order_acquire)) return std::nullopt;
        std::optional<T> letter = places_[at % Size].read();
        taken_.store(at + 1, std::memory_order_release); // the place is free again
        return letter;
    }

private:
    two::atomic<std::uint64_t> written_{0}; // only the writer changes it
    two::atomic<std::uint64_t> taken_{0};   // only the reader changes it
    two::plain<T> places_[Size];            // ordinary variables
};
