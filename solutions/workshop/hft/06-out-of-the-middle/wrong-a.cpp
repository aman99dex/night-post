#include "link.h"
#include <cstdint>

struct Order {
    std::uint64_t id = 0;
    std::uint32_t quantity = 0;
    Link next; // who came after me
    Link prev; // who came before me
};

// All orders at one price. The first who came stands at the front.
class Row {
public:
    void push_back(Order& order) {
        Order* before = last_;
        order.prev = before;
        order.next = nullptr;
        if (before) before->next = &order;
        else first_ = &order;
        last_ = &order;
    }

    // The order is in this row.
    void remove(Order& order) {
        Order* before = order.prev;
        Order* after = order.next;
        if (before) before->next = after;
        else first_ = after;
        if (after) after->prev = before; // forgets who is last when the last one leaves
    }

    Order* front() const { return first_; }

private:
    Link first_, last_;
};
