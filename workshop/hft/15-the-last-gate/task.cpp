#include <cstddef>
#include <cstdint>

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
        (void)now;
        if (order.quantity == 0 || order.quantity > limits_.max_quantity) return Answer::size;
        if (order.price > reference_ + limits_.max_distance) return Answer::price;
        if (position_ > limits_.max_position || position_ < -limits_.max_position) return Answer::position;
        return Answer::pass;
    }

    void on_trade(std::uint64_t id, std::uint32_t quantity) {
        (void)id;
        position_ += quantity;
    }
    void on_closed(std::uint64_t id) { (void)id; }

    void set_reference(std::int64_t price) { reference_ = price; }
    void stop() {}
    bool cancel_allowed() const { return true; }
    std::int64_t position() const { return position_; }

private:
    Limits limits_;
    std::int64_t reference_;
    std::int64_t position_ = 0;
};
