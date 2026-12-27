#include "link.h"
#include <cstdint>

struct Order {
    std::uint64_t id = 0;
    std::uint32_t quantity = 0;
    Link next; // who came after me
};

// All orders at one price. The first who came stands at the front.
class Row {
public:
    void push_back(Order& order) {
        order.next = nullptr;
        if (last_ == nullptr) first_ = &order;
        else last_->next = &order;
        last_ = &order;
    }

    // The order is in this row.
    void remove(Order& order) {
        Order* before = nullptr;
        for (Order* at = first_; at != &order; at = at->next) before = at;
        if (before) before->next = order.next;
        else first_ = order.next;
        if (last_ == &order) last_ = before;
    }

    Order* front() const { return first_; }

private:
    Link first_, last_;
};
