#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <unordered_map>

enum class Side { buy, sell };
enum class Answer { pass, stopped, old_id, size, price, value, position, too_fast };

struct Order {
    std::uint64_t id;
    Side side;
    std::int64_t price;
    std::uint32_t quantity;
};

struct Limits {
    std::uint32_t max_quantity;
    std::int64_t max_distance; // from the reference price
    std::int64_t max_value;    // price times quantity of one order
    std::int64_t max_position;
    std::size_t max_orders;    // so many may pass ...
    std::int64_t window;       // ... in this many nanoseconds
};

class Gate {
public:
    Gate(Limits limits, std::int64_t reference) : limits_(limits), reference_(reference) {}

    Answer check(const Order& order, std::int64_t now) {
        if (stopped_) return Answer::stopped;
        if (order.id <= last_id_) return Answer::old_id;
        last_id_ = order.id; // too early: a refused order uses up its id
        if (order.quantity == 0 || order.quantity > limits_.max_quantity) return Answer::size;
        if (order.price < 1 || order.price - reference_ > limits_.max_distance || reference_ - order.price > limits_.max_distance) return Answer::price;
        if (order.price > limits_.max_value / order.quantity) return Answer::value; // the product could be too big for 64 bits
        const bool too_far = order.side == Side::buy ? position_ + open_buys_ + order.quantity > limits_.max_position
                                                     : position_ - open_sells_ - order.quantity < -limits_.max_position;
        if (too_far) return Answer::position;
        while (!passed_.empty() && now - passed_.front() >= limits_.window) passed_.pop_front();
        if (passed_.size() >= limits_.max_orders) return Answer::too_fast;

        // everything is fine, and only now something changes
        last_id_ = order.id;
        passed_.push_back(now);
        open_[order.id] = {order.side, order.quantity};
        sum(order.side) += order.quantity;
        return Answer::pass;
    }

    void on_trade(std::uint64_t id, std::uint32_t quantity) {
        const auto it = open_.find(id);
        if (it == open_.end()) return;
        const Side side = it->second.side;
        position_ += side == Side::buy ? std::int64_t{quantity} : -std::int64_t{quantity};
        const std::uint32_t part = std::min(quantity, it->second.quantity);
        sum(side) -= part;
        if ((it->second.quantity -= part) == 0) open_.erase(it);
    }
    void on_closed(std::uint64_t id) {
        const auto it = open_.find(id);
        if (it == open_.end()) return;
        sum(it->second.side) -= it->second.quantity;
        open_.erase(it);
    }

    void set_reference(std::int64_t price) { reference_ = price; }
    void stop() { stopped_ = true; }
    bool cancel_allowed() const { return true; }
    std::int64_t position() const { return position_; }

private:
    struct Open {
        Side side;
        std::uint32_t quantity;
    };
    std::int64_t& sum(Side side) { return side == Side::buy ? open_buys_ : open_sells_; }

    Limits limits_;
    std::int64_t reference_;
    std::int64_t position_ = 0;
    std::int64_t open_buys_ = 0, open_sells_ = 0;
    std::uint64_t last_id_ = 0;
    std::unordered_map<std::uint64_t, Open> open_;
    std::deque<std::int64_t> passed_; // when the last orders passed
    bool stopped_ = false;
};
