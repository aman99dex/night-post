#include "weak.h"
#include <atomic>
#include <cstdint>
#include <optional>

struct Price {
    std::int64_t bid, ask, quantity;
    bool operator==(const Price&) const = default;
};

// The newest price. One thread writes, many read, and nobody waits for a lock.
class Board {
public:
    // Only one thread calls this.
    void write(const Price& price) {
        const std::uint64_t version = version_.load(std::memory_order_relaxed);
        version_.store(version + 1, std::memory_order_release); // odd: I am writing
        bid_.write(price.bid);
        ask_.write(price.ask);
        quantity_.write(price.quantity);
        version_.store(version + 2, std::memory_order_release); // even: done
    }

    // The price, or nothing when the writer was busy. Then the caller tries again.
    std::optional<Price> try_read() const {
        const std::uint64_t before = version_.load(std::memory_order_acquire);
        if (before % 2 == 1) return std::nullopt;
        Price copy{bid_.read(), ask_.read(), quantity_.read()};
        const std::uint64_t after = version_.load(std::memory_order_acquire);
        if (before != after) return std::nullopt;
        return copy;
    }

private:
    weak::atomic<std::uint64_t> version_{0};
    weak::plain<std::int64_t> bid_, ask_, quantity_;
};
