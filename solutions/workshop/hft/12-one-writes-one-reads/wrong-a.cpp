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
        if (at - taken_seen_ == Size) {
            taken_seen_ = taken_.load(std::memory_order_acquire); // the reader is done with these places
            if (at - taken_seen_ == Size) return false;
        }
        places_[at % Size].write(letter);
        written_.store(at + 1, std::memory_order_release); // the letter goes along with the number
        return true;
    }

    // Only the reader calls this. Nothing when the ring is empty.
    std::optional<T> pop() {
        const std::uint64_t at = taken_.load(std::memory_order_relaxed);
        if (at == written_seen_) {
            written_seen_ = written_.load(std::memory_order_acquire); // these letters are ready
            if (at == written_seen_) return std::nullopt;
        }
        std::optional<T> letter = places_[at % Size].read();
        taken_.store(at + 1, std::memory_order_relaxed); // nothing was written, so what could go wrong
        return letter;
    }

private:
    two::atomic<std::uint64_t> written_{0}; // only the writer changes it
    std::uint64_t taken_seen_ = 0;          // only the writer uses it
    two::atomic<std::uint64_t> taken_{0};   // only the reader changes it
    std::uint64_t written_seen_ = 0;        // only the reader uses it
    two::plain<T> places_[Size];            // ordinary variables
};
