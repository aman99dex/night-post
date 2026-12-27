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

// The same book for prices from 0 to 4,095, without a map.
class FlatBook {
public:
    static constexpr int prices = 4096;

    void add(Side side, int price, std::uint32_t quantity) { half(side).add(price, quantity); }
    void take(Side side, int price, std::uint32_t quantity) { half(side).take(price, quantity); }

    std::optional<Level> best_bid() const {
        if (!bids_.top) return std::nullopt;
        return bids_.level(bids_.highest());
    }
    std::optional<Level> best_ask() const {
        if (!asks_.top) return std::nullopt;
        return asks_.level(asks_.lowest());
    }

private:
    // One side. Two layers of bits say where the full levels are.
    struct Half {
        Row<std::uint32_t, prices> quantities;
        Row<std::uint64_t, 64> marks; // one bit for each price
        std::uint64_t top = 0;        // one bit for each number in marks

        void add(int price, std::uint32_t quantity) {
            quantities[place(price)] += quantity;
            marks[place(price / 64)] |= bit(price % 64);
            top |= bit(price / 64);
        }
        void take(int price, std::uint32_t quantity) {
            if ((quantities[place(price)] -= quantity) != 0) return;
            marks[place(price / 64)] &= ~bit(price % 64); // the top layer still says that somebody is there
        }
        int lowest() const {
            const int word = std::countr_zero(top);
            return word * 64 + std::countr_zero(marks[place(word)]);
        }
        int highest() const {
            const int word = 63 - std::countl_zero(top);
            return word * 64 + 63 - std::countl_zero(marks[place(word)]);
        }
        Level level(int price) const { return {price, quantities[place(price)]}; }

        static std::uint64_t bit(int n) { return std::uint64_t{1} << n; }
        static std::size_t place(int n) { return static_cast<std::size_t>(n); }
    };
    Half& half(Side side) { return side == Side::buy ? bids_ : asks_; }
    Half bids_, asks_;
};
