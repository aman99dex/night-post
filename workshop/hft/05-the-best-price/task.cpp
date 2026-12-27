#include "row.h"
#include <bit>
#include <cstddef>
#include <cstdint>
#include <map>
#include <optional>

enum class Side { buy, sell };

struct Level {
    int price;
    std::uint32_t quantity;
    bool operator==(const Level&) const = default;
};

// The book with two sorted maps from price to quantity.
class MapBook {
public:
    void add(Side side, int price, std::uint32_t quantity) { levels(side)[price] += quantity; }
    void take(Side side, int price, std::uint32_t quantity) { levels(side)[price] -= quantity; }

    // The highest price somebody wants to pay.
    std::optional<Level> best_bid() const {
        if (bids_.empty()) return std::nullopt;
        return Level{bids_.begin()->first, bids_.begin()->second};
    }
    // The lowest price somebody wants to have.
    std::optional<Level> best_ask() const {
        if (asks_.empty()) return std::nullopt;
        return Level{asks_.begin()->first, asks_.begin()->second};
    }

private:
    std::map<int, std::uint32_t>& levels(Side side) { return side == Side::buy ? bids_ : asks_; }
    std::map<int, std::uint32_t> bids_, asks_;
};

// The same book for prices from 0 to 4,095, without a map.
class FlatBook {
public:
    static constexpr int prices = 4096;

    void add(Side side, int price, std::uint32_t quantity) { levels(side)[place(price)] += quantity; }
    void take(Side side, int price, std::uint32_t quantity) { levels(side)[place(price)] -= quantity; }

    std::optional<Level> best_bid() const {
        for (int price = prices - 1; price >= 0; --price) {
            if (std::uint32_t quantity = bids_[place(price)]) return Level{price, quantity};
        }
        return std::nullopt;
    }
    std::optional<Level> best_ask() const {
        for (int price = 0; price < prices; ++price) {
            if (std::uint32_t quantity = asks_[place(price)]) return Level{price, quantity};
        }
        return std::nullopt;
    }

private:
    static std::size_t place(int price) { return static_cast<std::size_t>(price); }
    Row<std::uint32_t, prices>& levels(Side side) { return side == Side::buy ? bids_ : asks_; }
    Row<std::uint32_t, prices> bids_, asks_;
};
