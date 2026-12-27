#include <algorithm>
#include <cstdint>
#include <list>
#include <map>
#include <unordered_map>
#include <vector>

enum class Side { buy, sell };
enum class Kind { limit, now_or_never };

struct Trade {
    std::uint64_t waiting;  // the order that was in the book
    std::uint64_t incoming; // the order that came in and found it
    std::int64_t price;
    std::uint32_t quantity;
    bool operator==(const Trade&) const = default;
};

class Engine {
public:
    std::vector<Trade> submit(std::uint64_t id, Side side, std::int64_t price, std::uint32_t quantity, Kind kind = Kind::limit) {
        std::vector<Trade> trades;
        Half& other = side == Side::buy ? asks_ : bids_;
        const std::int64_t limit = side == Side::buy ? price : -price; // in the keys of the other half
        while (quantity && !other.empty() && other.begin()->first <= limit) {
            const auto level = other.begin();
            Order& first = level->second.front();
            const std::uint32_t part = std::min(quantity, first.quantity);
            trades.push_back({first.id, id, price, part}); // the price of the one who came in
            quantity -= part;
            first.quantity -= part;
            if (first.quantity == 0) cancel(first.id);
        }
        if (quantity && kind == Kind::limit) {
            const std::int64_t at = key(side, price);
            Row& row = mine(side)[at];
            where_[id] = row.insert(row.end(), {id, side, price, quantity});
        }
        return trades;
    }

    bool cancel(std::uint64_t id) {
        const auto it = where_.find(id);
        if (it == where_.end()) return false;
        const auto order = it->second;
        Half& half = mine(order->side);
        const auto level = half.find(key(order->side, order->price));
        level->second.erase(order);
        if (level->second.empty()) half.erase(level);
        where_.erase(it);
        return true;
    }

    std::vector<Trade> amend(std::uint64_t id, std::int64_t price, std::uint32_t quantity) {
        const auto it = where_.find(id);
        if (it == where_.end()) return {};
        Order& order = *it->second;
        if (order.price == price && quantity <= order.quantity) {
            order.quantity = quantity;
            return {};
        }
        const Side side = order.side;
        cancel(id);
        return submit(id, side, price, quantity);
    }

    std::uint32_t waiting(std::uint64_t id) const {
        const auto it = where_.find(id);
        return it == where_.end() ? 0 : it->second->quantity;
    }

private:
    struct Order {
        std::uint64_t id;
        Side side;
        std::int64_t price;
        std::uint32_t quantity;
    };
    using Row = std::list<Order>;               // one price, the oldest order first
    using Half = std::map<std::int64_t, Row>;   // the best price first, see key()

    // Bids are stored under -price, so that begin() is the best level on both sides.
    static std::int64_t key(Side side, std::int64_t price) { return side == Side::buy ? -price : price; }
    Half& mine(Side side) { return side == Side::buy ? bids_ : asks_; }

    Half bids_, asks_;
    std::unordered_map<std::uint64_t, Row::iterator> where_;
};
