#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <string>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
using enum Side;
std::string name(Answer a) {
    switch (a) {
        case Answer::pass: return "pass";
        case Answer::stopped: return "stopped";
        case Answer::old_id: return "old_id";
        case Answer::size: return "size";
        case Answer::price: return "price";
        case Answer::value: return "value";
        case Answer::position: return "position";
        case Answer::too_fast: return "too_fast";
    }
    return "something unknown";
}

struct Night {
    Limits limits;
    Gate gate;
    std::string story;
    std::int64_t now = 1'000'000;
    std::uint64_t id = 0;
    Night(Limits l, std::int64_t reference) : limits(l), gate(l, reference), story("    The reference price is " + std::to_string(reference) + ".\n") {}

    void order(std::uint64_t with_id, Side side, std::uint32_t q, std::int64_t price, Answer want, const std::string& why = "") {
        story += "    order " + std::to_string(with_id) + (side == buy ? " buys " : " sells ") + std::to_string(q) + " at " + std::to_string(price) + ", at time " + std::to_string(now) + "\n";
        const Answer got = gate.check({with_id, side, price, q}, now);
        need(got == want, "This happened:\n" + story + "The gate should answer `" + name(want) + "`, but it answered `" + name(got) + "`." + (why.empty() ? "" : "\n" + why));
        story += "        " + name(got) + "\n";
    }
    // the next order with a fresh id
    void next(Side side, std::uint32_t q, std::int64_t price, Answer want, const std::string& why = "") {
        order(++id, side, q, price, want, why);
    }
    void trade(std::uint64_t which, std::uint32_t q, std::int64_t position) {
        story += "    " + std::to_string(q) + " of order " + std::to_string(which) + " are traded\n";
        gate.on_trade(which, q);
        need(gate.position() == position, "This happened:\n" + story + "position() should be " + std::to_string(position) + ", but it is " + std::to_string(gate.position()) + ".");
    }
    void closed(std::uint64_t which) {
        story += "    order " + std::to_string(which) + " is closed\n";
        gate.on_closed(which);
    }
};

int main() {
    constexpr std::int64_t wide = 1'000'000'000'000;
    const Limits open{1'000, wide, wide, wide, 1'000, 1'000};
    {
        Night n(open, 5'000);
        n.next(buy, 0, 5'000, Answer::size);
        n.next(buy, 1'001, 5'000, Answer::size);
        n.next(buy, 1'000, 5'000, Answer::pass);
    }
    {
        Limits l = open;
        l.max_distance = 100;
        Night n(l, 5'000);
        n.next(buy, 1, 5'100, Answer::pass);
        n.next(buy, 1, 5'101, Answer::price);
        n.next(sell, 1, 4'899, Answer::price, "Too cheap is as wrong as too expensive.");
        n.next(sell, 1, 4'900, Answer::pass);
        n.gate.set_reference(50);
        n.story += "    The reference price is 50 now.\n";
        n.next(sell, 1, 0, Answer::price, "A price below 1 is never good, also when it is near the reference.");
        n.next(sell, 1, 1, Answer::pass);
    }
    {
        Limits l = open;
        l.max_quantity = 4'000'000'000;
        l.max_value = 1'000'000;
        Night n(l, 5'000);
        n.next(buy, 200, 5'000, Answer::pass);
        n.next(buy, 201, 5'000, Answer::value);
        n.gate.set_reference(4'611'686'018);
        n.story += "    The reference price is 4611686018 now.\n";
        n.next(buy, 4'000'000'000, 4'611'686'018, Answer::value, "Price times quantity does not fit into 64 bits with a sign here, so the product became negative. Divide instead of multiplying, or calculate with more bits.");
    }
    {
        Limits l = open;
        l.max_distance = INT64_MAX;
        Night n(l, 5'000);
        n.next(buy, 2, INT64_MAX, Answer::value, "The price is allowed, because max_distance has no real limit here. The value is not. Reference plus max_distance runs over the end of 64 bits, but the difference of two prices never does.");
    }
    {
        // position: what can still happen
        Limits l = open;
        l.max_position = 100;
        Night n(l, 5'000);
        n.next(buy, 60, 5'000, Answer::pass);
        n.next(buy, 41, 5'000, Answer::position, "Order 1 is still open. When both trade, the position is 101.");
        n.next(buy, 40, 5'000, Answer::pass, "60 and 40 make 100, and that is allowed.");
        n.next(buy, 1, 5'000, Answer::position);
        n.next(sell, 100, 5'000, Answer::pass, "Open buys do not make room for sells, but they are no obstacle either: when only the sell trades, the position is -100.");
        n.next(sell, 1, 5'000, Answer::position);
        n.trade(1, 60, 60);
        n.next(buy, 1, 5'000, Answer::position, "60 are traded and 40 are open. That is still 100.");
        n.next(sell, 60, 5'000, Answer::pass, "The position is 60 and 100 are open to be sold, so 60 more can be sold down to -100.");
        n.next(sell, 1, 5'000, Answer::position);
        n.trade(3, 15, 75);
        n.closed(3);
        n.next(buy, 25, 5'000, Answer::pass, "25 of order 3 were cancelled. They cannot trade any more, so there is room for them.");
        n.next(buy, 1, 5'000, Answer::position);
        n.trade(5, 100, -25);
        n.closed(5); // was already empty
        n.closed(3); // closed twice
        n.trade(999, 7, -25);
        n.next(sell, 16, 5'000, Answer::position, "The position is -25 and 60 are open to be sold. 15 more are allowed, but not 16.");
        n.next(sell, 15, 5'000, Answer::pass);
        n.next(buy, 101, 5'000, Answer::position, "The position is -25 and 25 are open to be bought. 100 more are allowed.");
        n.next(buy, 100, 5'000, Answer::pass);
    }
    {
        Night n(open, 5'000);
        n.order(5, buy, 1, 5'000, Answer::pass);
        n.order(5, buy, 1, 5'000, Answer::old_id, "The same order came twice, perhaps after a retry. It must go out only once.");
        n.order(4, buy, 1, 5'000, Answer::old_id);
        n.order(9, buy, 0, 5'000, Answer::size);
        n.order(8, buy, 1, 5'000, Answer::pass, "Order 9 was refused, so it did not use up any id.");
    }
    {
        Limits l = open;
        l.max_orders = 3;
        l.window = 1'000;
        Night n(l, 5'000);
        n.next(buy, 1, 5'000, Answer::pass);
        n.now += 400;
        n.next(buy, 1, 5'000, Answer::pass);
        n.next(buy, 1, 5'000, Answer::pass);
        n.now += 599;
        n.next(buy, 1, 5'000, Answer::too_fast, "Three orders passed in the last 1,000 nanoseconds.");
        n.now += 1;
        n.next(buy, 1, 5'000, Answer::pass, "The first order passed exactly 1,000 nanoseconds ago, so it does not count any more. The refused one never counted.");
        n.now += 399;
        n.next(buy, 1, 5'000, Answer::too_fast, "The window slides with every order. It does not start again at round times.");
        n.now += 1;
        n.next(buy, 1, 5'000, Answer::pass);
        n.next(buy, 1, 5'000, Answer::pass);
        n.next(buy, 1, 5'000, Answer::too_fast);
        n.now += 5'000;
        for (int i = 0; i < 3; ++i) n.next(buy, 1, 5'000, Answer::pass);
        n.next(buy, 1, 5'000, Answer::too_fast);
    }
    {
        Limits l = open;
        l.max_position = 10;
        Night n(l, 5'000);
        n.next(buy, 10, 5'000, Answer::pass);
        n.gate.stop();
        n.story += "    stop()\n";
        n.next(sell, 1, 5'000, Answer::stopped);
        n.order(1, buy, 0, -5, Answer::stopped, "The rules are tested from top to bottom.");
        need(n.gate.cancel_allowed(), "After stop(), cancels must still go out. They are the only way to make the risk smaller.");
        n.trade(1, 4, 4); // news from outside still counts
    }
    {
        // everything together, for a while: a runaway strategy
        Night n({50, 200, 200'000, 500, 20, 1'000'000}, 3'000);
        int passed = 0;
        for (std::uint64_t i = 1; i <= 100'000; ++i) passed += n.gate.check({i, buy, 3'000, 25}, static_cast<std::int64_t>(i) * 1'000) == Answer::pass;
        need(passed == 20, "A strategy ran wild and sent 100,000 orders to buy 25. The position may be 500, so exactly 20 of them should pass. " + std::to_string(passed) + " passed.");
        std::cout << "A strategy ran wild and sent 100,000 orders. 20 passed the gate." << std::endl;
    }
}
