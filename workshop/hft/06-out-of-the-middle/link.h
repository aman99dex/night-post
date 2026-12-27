#pragma once

struct Order;

// How often somebody followed a Link.
inline long steps = 0;

// A pointer to an order. It works like `Order*` and counts when it is read.
// You do not need to change this file.
class Link {
public:
    Link(Order* to = nullptr) : to_(to) {}
    operator Order*() const { return follow(); }
    Order* operator->() const { return follow(); }

private:
    Order* follow() const {
        ++steps;
        return to_;
    }
    Order* to_;
};
