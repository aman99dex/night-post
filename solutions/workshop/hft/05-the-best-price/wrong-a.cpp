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
    void take(Side side, int price, std::uint32_t quantity) {
        auto& all = levels(side);
        auto it = all.find(price);
        if (it != all.end() && (it->second -= quantity) == 0) all.erase(it);
    }

    // The highest price somebody wants to pay.
    std::optional<Level> best_bid() const {
        if (bids_.empty()) return std::nullopt;
        return Level{bids_.rbegin()->first, bids_.rbegin()->second};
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

// Remembers the best price and walks to the next one when it is empty. Fast on a full book, slow on a thin one.
class FlatBook {
public:
    static constexpr int prices = 4096;

    void add(Side side, int price, std::uint32_t quantity) {
        if (side == Side::buy) {
            bids_[place(price)] += quantity;
            if (price > bid_) bid_ = price;
        } else {
            asks_[place(price)] += quantity;
            if (price < ask_) ask_ = price;
        }
    }
    void take(Side side, int price, std::uint32_t quantity) {
        if (side == Side::buy) {
            bids_[place(price)] -= quantity;
            while (bid_ >= 0 && !bids_[place(bid_)]) --bid_;
        } else {
            asks_[place(price)] -= quantity;
            while (ask_ < prices && !asks_[place(ask_)]) ++ask_;
        }
    }
    std::optional<Level> best_bid() const {
        if (bid_ < 0) return std::nullopt;
        return Level{bid_, bids_[place(bid_)]};
    }
    std::optional<Level> best_ask() const {
        if (ask_ == prices) return std::nullopt;
        return Level{ask_, asks_[place(ask_)]};
    }

private:
    static std::size_t place(int price) { return static_cast<std::size_t>(price); }
    Row<std::uint32_t, prices> bids_, asks_;
    int bid_ = -1, ask_ = prices;
};
