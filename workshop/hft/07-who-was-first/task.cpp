#include <algorithm>
#include <cstddef>
#include <cstdint>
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
        for (Order& other : orders_) {
            if (other.side == side || quantity == 0) continue;
            if (side == Side::buy ? other.price > price : other.price < price) continue;
            std::uint32_t part = std::min(quantity, other.quantity);
            trades.push_back({other.id, id, price, part});
            other.quantity -= part;
            quantity -= part;
        }
        std::erase_if(orders_, [](const Order& o) { return o.quantity == 0; });
        if (quantity && kind == Kind::limit) orders_.push_back({id, side, price, quantity});
        return trades;
    }

    bool cancel(std::uint64_t id) {
        return std::erase_if(orders_, [&](const Order& o) { return o.id == id; }) > 0;
    }

    std::vector<Trade> amend(std::uint64_t id, std::int64_t price, std::uint32_t quantity) {
        for (Order& o : orders_) {
            if (o.id != id) continue;
            o.price = price;
            o.quantity = quantity;
        }
        return {};
    }

    std::uint32_t waiting(std::uint64_t id) const {
        for (const Order& o : orders_) {
            if (o.id == id) return o.quantity;
        }
        return 0;
    }

private:
    struct Order {
        std::uint64_t id;
        Side side;
        std::int64_t price;
        std::uint32_t quantity;
    };
    std::vector<Order> orders_; // in the order in which they came
};
