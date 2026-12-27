#include "task.cpp"
#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <map>
#include <random>
#include <string>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
using enum Side;
using Trades = std::vector<Trade>;

std::string show(const Trades& trades) {
    std::string s;
    for (std::size_t i = 0; i < trades.size() && i < 8; ++i) {
        const Trade& t = trades[i];
        s += "\n    " + std::to_string(t.quantity) + " at price " + std::to_string(t.price) + ", waiting order " + std::to_string(t.waiting) + " with incoming order " + std::to_string(t.incoming);
    }
    return trades.empty() ? "\n    no trade" : trades.size() > 8 ? s + "\n    ..." : s;
}

struct Story {
    int point;
    Engine engine;
    std::string story;
    void tell(const std::string& what, const Trades& got, const Trades& want) {
        story += "    " + what + "\n";
        Trades same = got;
        for (std::size_t i = 0; i < same.size() && i < want.size(); ++i) same[i].price = want[i].price;
        need(got == want || same != want, "Point 2. This happened:\n" + story + "The last line should give:" + show(want) + "\nBut it gave:" + show(got) + "\nThe partners are right, only the price is not.");
        need(got == want, "Point " + std::to_string(point) + ". This happened:\n" + story + "The last line should give:" + show(want) + "\nBut it gave:" + show(got));
    }
    void order(std::uint64_t id, Side side, std::int64_t price, std::uint32_t q, const Trades& want, Kind kind = Kind::limit) {
        tell("order " + std::to_string(id) + (side == buy ? " buys " : " sells ") + std::to_string(q) + " at " + std::to_string(price) + (kind == Kind::limit ? "" : ", now or never"), engine.submit(id, side, price, q, kind), want);
    }
    void amend(std::uint64_t id, std::int64_t price, std::uint32_t q, const Trades& want) {
        tell("order " + std::to_string(id) + " changes to " + std::to_string(q) + " at " + std::to_string(price), engine.amend(id, price, q), want);
    }
    void cancel(std::uint64_t id, bool want) {
        bool got = engine.cancel(id);
        story += "    cancel order " + std::to_string(id) + "\n";
        need(got == want, "Point " + std::to_string(point) + ". This happened:\n" + story + "The last line should return " + (want ? "true" : "false") + ".");
    }
    void waits(std::uint64_t id, std::uint32_t want) {
        auto got = engine.waiting(id);
        need(got == want, "Point " + std::to_string(point) + ". This happened:\n" + story + "Now " + std::to_string(want) + " of order " + std::to_string(id) + " should wait in the book, but waiting(" + std::to_string(id) + ") is " + std::to_string(got) + ".");
    }
};

int main() {
    {
        Story s{1, {}, ""};
        s.order(1, sell, 102, 5, {});
        s.order(2, sell, 100, 5, {});
        s.order(3, sell, 100, 5, {});
        s.order(4, buy, 100, 1, {{2, 4, 100, 1}});
        s.order(5, buy, 99, 5, {});
        s.order(6, buy, 98, 5, {});
        s.order(7, buy, 99, 5, {});
        s.order(8, sell, 98, 12, {{5, 8, 99, 5}, {7, 8, 99, 5}, {6, 8, 98, 2}});
    }
    {
        Story s{2, {}, ""};
        s.order(1, sell, 100, 5, {});
        s.order(2, buy, 105, 3, {{1, 2, 100, 3}});
        s.order(3, buy, 97, 4, {});
        s.order(4, sell, 90, 1, {{3, 4, 97, 1}});
    }
    {
        Story s{3, {}, ""};
        s.order(1, sell, 100, 5, {});
        s.order(2, sell, 101, 5, {});
        s.order(3, buy, 101, 12, {{1, 3, 100, 5}, {2, 3, 101, 5}});
        s.waits(3, 2);
        s.waits(1, 0);
        s.order(4, sell, 101, 1, {{3, 4, 101, 1}});
        s.waits(3, 1);
        s.order(5, sell, 101, 6, {{3, 5, 101, 1}}, Kind::now_or_never);
        s.waits(5, 0);
        s.order(6, buy, 101, 1, {});
        s.waits(6, 1);
    }
    {
        Story s{4, {}, ""};
        for (std::uint64_t id : {1, 2, 3}) s.order(id, sell, 100, 5, {});
        s.cancel(2, true);
        s.cancel(2, false);
        s.cancel(77, false);
        s.waits(2, 0);
        s.order(4, buy, 100, 7, {{1, 4, 100, 5}, {3, 4, 100, 2}});
        s.cancel(1, false);
        s.cancel(3, true);
        s.order(5, buy, 100, 1, {});
    }
    {
        Story s{5, {}, ""};
        for (std::uint64_t id : {1, 2, 3}) s.order(id, sell, 100, 5, {});
        s.amend(1, 100, 3, {}); // smaller: keeps its place
        s.amend(2, 100, 9, {}); // bigger: goes to the end
        s.order(4, buy, 100, 9, {{1, 4, 100, 3}, {3, 4, 100, 5}, {2, 4, 100, 1}});
        s.waits(2, 8);
        s.order(5, buy, 98, 4, {});
        s.amend(2, 98, 8, {{5, 2, 98, 4}}); // now it crosses
        s.waits(2, 4);
        s.amend(55, 98, 8, {});
        s.waits(55, 0);
        s.order(6, buy, 98, 9, {{2, 6, 98, 4}});
        s.amend(6, 98, 5, {});
        s.waits(6, 5);
    }

    // A long evening. The judge keeps its own list and checks every trade against the rule on the wall.
    struct Waiting { Side side; std::int64_t price; std::uint32_t quantity; long since; };
    std::map<std::uint64_t, Waiting> list;
    std::mt19937 dice(11);
    Engine engine;
    long now = 0, trades_seen = 0;
    auto judge = [&](std::uint64_t id, Side side, std::int64_t price, std::uint32_t quantity, bool stays, const Trades& trades, const std::string& what) {
        auto best = [&] {
            auto found = list.end();
            for (auto it = list.begin(); it != list.end(); ++it) {
                const Waiting& w = it->second;
                if (w.side == side || (side == buy ? w.price > price : w.price < price)) continue;
                if (found == list.end() || (side == buy ? w.price < found->second.price : w.price > found->second.price) || (w.price == found->second.price && w.since < found->second.since)) found = it;
            }
            return found;
        };
        for (const Trade& t : trades) {
            auto it = best();
            const std::string at = "A long evening with random orders. " + what + " ";
            need(quantity && it != list.end(), at + "It traded more than it could.");
            need(t.waiting == it->first, at + "It should trade with order " + std::to_string(it->first) + " (price " + std::to_string(it->second.price) + "), who is first by the rule. It traded with order " + std::to_string(t.waiting) + ".");
            const Trade want{it->first, id, it->second.price, std::min(quantity, it->second.quantity)};
            need(t == want, at + "It should give:" + show({want}) + "\nBut it gave:" + show({t}));
            quantity -= t.quantity;
            if (!(it->second.quantity -= t.quantity)) list.erase(it);
            ++trades_seen;
        }
        need(!quantity || best() == list.end(), "A long evening with random orders. " + what + " " + std::to_string(quantity) + " of it are left, and there is still somebody to trade with.");
        if (quantity && stays) list[id] = {side, price, quantity, ++now};
    };
    for (std::uint64_t id = 1; id <= 15'000; ++id) {
        auto some = [&]() -> std::uint64_t { return id - 1 - dice() % std::min<std::uint64_t>(id, 60); };
        Side side = dice() % 2 ? buy : sell;
        std::int64_t price = 1000 + static_cast<int>(dice() % 9) - (side == buy ? 6 : 2);
        std::uint32_t quantity = 1 + static_cast<std::uint32_t>(dice() % 20);
        const Kind kind = dice() % 6 ? Kind::limit : Kind::now_or_never;
        judge(id, side, price, quantity, kind == Kind::limit, engine.submit(id, side, price, quantity, kind), "Order " + std::to_string(id) + (side == buy ? " buys " : " sells ") + std::to_string(quantity) + " at " + std::to_string(price) + ".");
        if (std::uint64_t old = some(); dice() % 3 == 0) {
            need(engine.cancel(old) == (list.erase(old) == 1), "A long evening with random orders. cancel(" + std::to_string(old) + ") returned the wrong answer.");
        }
        if (std::uint64_t old = some(); dice() % 3 == 0) {
            price = 1000 + static_cast<int>(dice() % 9) - 4;
            quantity = 1 + static_cast<std::uint32_t>(dice() % 20);
            auto trades = engine.amend(old, price, quantity);
            const std::string what = "Order " + std::to_string(old) + " changes to " + std::to_string(quantity) + " at " + std::to_string(price) + ".";
            auto it = list.find(old);
            if (it == list.end()) need(trades.empty() && engine.waiting(old) == 0, what + " It does not wait any more, so nothing should happen.");
            else if (it->second.price == price && quantity <= it->second.quantity) {
                need(trades.empty(), what + " It keeps its place, so it cannot trade now.");
                it->second.quantity = quantity;
            } else {
                Side mine = it->second.side;
                list.erase(it);
                judge(old, mine, price, quantity, true, trades, what);
            }
        }
        const std::uint64_t one = some();
        auto it = list.find(one);
        need(engine.waiting(one) == (it == list.end() ? 0 : it->second.quantity), "A long evening with random orders. waiting(" + std::to_string(one) + ") is wrong.");
    }
    std::cout << "15,000 orders and " << trades_seen << " trades, and nobody was served out of turn." << std::endl;
}
