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
        version_.store(version + 1, std::memory_order_relaxed); // odd: I am writing
        weak::fence(std::memory_order_release); // who sees one of the new numbers also sees the odd version
        bid_.store(price.bid, std::memory_order_relaxed);
        ask_.store(price.ask, std::memory_order_relaxed);
        quantity_.store(price.quantity, std::memory_order_relaxed);
        version_.store(version + 2, std::memory_order_release); // even: done, and the numbers go along
    }

    // The price, or nothing when the writer was busy. Then the caller tries again.
    std::optional<Price> try_read() const {
        const std::uint64_t before = version_.load(std::memory_order_acquire);
        if (before % 2 == 1) return std::nullopt;
        const Price copy{bid_.load(std::memory_order_relaxed), ask_.load(std::memory_order_relaxed), quantity_.load(std::memory_order_relaxed)};
        weak::fence(std::memory_order_acquire); // the partner of the fence in write
        const std::uint64_t after = version_.load(std::memory_order_relaxed);
        if (before != after) return std::nullopt;
        return copy;
    }

private:
    weak::atomic<std::uint64_t> version_{0};
    weak::atomic<std::int64_t> bid_, ask_, quantity_;
};
