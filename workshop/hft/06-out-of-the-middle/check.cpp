#include "count_new.h"
#include "task.cpp"
#include <algorithm>
#include <iostream>
#include <random>
#include <string>
#include <type_traits>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
using Ids = std::vector<std::uint64_t>;
std::string show(const Ids& ids) {
    std::string s;
    for (std::size_t i = 0; i < ids.size() && i < 15; ++i) s += (i ? " " : "") + std::to_string(ids[i]);
    return ids.empty() ? "nobody" : ids.size() > 15 ? s + " ..." : s;
}
// Everybody from the front to the end. Stops when there are more than there can be.
Ids walk(const Row& row, std::size_t most) {
    Ids ids;
    for (Order* at = row.front(); at && ids.size() <= most; at = at->next) ids.push_back(at->id);
    return ids;
}

struct Small {
    std::vector<Order> orders = std::vector<Order>(6);
    Row row;
    Ids want;
    std::string story;
    Small() {
        for (std::uint64_t i = 0; i < orders.size(); ++i) orders[i].id = i;
    }
    void look() {
        Ids got = walk(row, 10);
        need(got == want, "These things happened: " + story + ".\nFrom front to end there should be: " + show(want) + "\nBut going along next gives:        " + show(got));
    }
    void join(std::size_t id) {
        story += (story.empty() ? "" : ", ") + std::to_string(id) + " joins";
        row.push_back(orders[id]);
        want.push_back(id);
        look();
    }
    void leave(std::size_t id) {
        story += ", " + std::to_string(id) + " leaves";
        row.remove(orders[id]);
        std::erase(want, id);
        look();
    }
};

int main() {
    need(std::is_same_v<decltype(Order::next), Link>, "Order::next should stay a Link. With an ordinary pointer nobody counts the steps.");
    need(Row{}.front() == nullptr, "The front of an empty row should be nullptr.");
    {
        Small s;
        for (std::size_t id : {1, 2, 3, 4, 5}) s.join(id);
        s.leave(3); // middle
        s.leave(2); // next to the hole
        s.leave(1); // front
        s.leave(5); // end
        s.join(2);  // was here before
        s.join(5);
        s.leave(4);
        s.leave(5);
        s.leave(2); // the last one
        s.join(3);
        s.join(1);
    }

    constexpr std::size_t many = 20'000;
    std::vector<Order> orders(many);
    Row row;
    for (std::size_t i = 0; i < many; ++i) orders[i].id = i;
    long before = requests, asked = 0;
    long joining = 0;
    for (Order& o : orders) {
        steps = 0;
        row.push_back(o);
        joining = std::max(joining, steps);
    }
    asked += requests - before;
    // three quarters leave, in a random order
    std::vector<std::size_t> leave(many);
    for (std::size_t i = 0; i < many; ++i) leave[i] = i;
    std::shuffle(leave.begin(), leave.end(), std::mt19937(3));
    while (leave.size() > many * 3 / 4) leave.pop_back();
    before = requests;
    long worst = 0, sum = 0;
    for (std::size_t i : leave) {
        steps = 0;
        row.remove(orders[i]);
        worst = std::max(worst, steps);
        sum += steps;
        if (sum >= 20'000'000) need(false, "20,000 orders stand in a row, and 15,000 of them leave from anywhere. After " + std::to_string(sum) + " steps along the links it was still not finished. 8 steps are allowed for each.\nHow could an order know who stands before it?");
    }
    asked += requests - before;
    std::vector<bool> gone(many);
    for (std::size_t i : leave) gone[i] = true;
    Ids want;
    for (std::size_t i = 0; i < many; ++i) if (!gone[i]) want.push_back(i);
    need(walk(row, many) == want, "20,000 orders stood in a row and 15,000 of them left in a random order. The others are not all there, or not in the order in which they came.");
    need(worst <= 8 && joining <= 8, "The result is right, but one call of remove needed " + std::to_string(worst) + " steps, and one call of push_back " + std::to_string(joining) + ". 8 are allowed.\nAll 15,000 cancels together needed " + std::to_string(sum) + " steps. How could an order know who stands before it?");
    need(asked == 0, "The row asked for new memory " + std::to_string(asked) + " times. The links should live inside of the orders.");
    std::cout << "15,000 orders left from anywhere in the row. The most expensive one needed " << worst << " steps." << std::endl;
}
