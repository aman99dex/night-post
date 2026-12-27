#include "link.h"
#include <cstdint>
#include <list>
#include <unordered_map>

struct Order {
    std::uint64_t id = 0;
    std::uint32_t quantity = 0;
    Link next; // who came after me
};

// Constant time, but with a list, a table and new memory for every order.
class Row {
public:
    void push_back(Order& order) {
        order.next = nullptr;
        if (!all_.empty()) all_.back()->next = &order;
        where_[&order] = all_.insert(all_.end(), &order);
    }
    void remove(Order& order) {
        auto it = where_.at(&order);
        Order* after = order.next;
        if (it != all_.begin()) (*std::prev(it))->next = after;
        all_.erase(it);
        where_.erase(&order);
    }
    Order* front() const { return all_.empty() ? nullptr : all_.front(); }

private:
    std::list<Order*> all_;
    std::unordered_map<Order*, std::list<Order*>::iterator> where_;
};
