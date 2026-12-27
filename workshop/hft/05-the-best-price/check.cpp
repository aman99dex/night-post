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
std::string show(const std::optional<Level>& l) { return l ? std::to_string(l->quantity) + " at price " + std::to_string(l->price) : "nothing"; }

template <class Book>
void best(const Book& book, const std::string& when, std::optional<Level> bid, std::optional<Level> ask) {
    auto b = book.best_bid(), a = book.best_ask();
    need(b == bid, when + ": the best bid should be " + show(bid) + ", but it is " + show(b) + ".");
    need(a == ask, when + ": the best ask should be " + show(ask) + ", but it is " + show(a) + ".");
}

template <class Book>
void by_hand(const std::string& name) {
    static Book book;
    using enum Side;
    best(book, name + ", empty", {}, {});
    book.add(buy, 100, 5);
    book.add(buy, 98, 7);
    book.add(sell, 103, 4);
    book.add(sell, 101, 9);
    best(book, name + ", bids at 100 and 98, asks at 103 and 101", Level{100, 5}, Level{101, 9});
    book.add(buy, 100, 6);
    book.take(sell, 101, 2);
    best(book, name + ", 6 more at the bid 100, 2 fewer at the ask 101", Level{100, 11}, Level{101, 7});
    book.take(buy, 100, 11);
    best(book, name + ", everything at the bid 100 is gone", Level{98, 7}, Level{101, 7});
    book.take(sell, 101, 7);
    best(book, name + ", everything at the ask 101 is gone too", Level{98, 7}, Level{103, 4});
    book.take(buy, 98, 7);
    book.take(sell, 103, 4);
    best(book, name + ", all levels are empty again", {}, {});
    for (int price : {0, 63, 64, 4095}) {
        for (Side side : {buy, sell}) {
            book.add(side, price, 1);
            best(book, name + ", only one level", side == buy ? std::optional(Level{price, 1}) : std::nullopt, side == sell ? std::optional(Level{price, 1}) : std::nullopt);
            book.take(side, price, 1);
        }
    }
    best(book, name + ", all levels are empty again", {}, {});
}

int main() {
    by_hand<MapBook>("MapBook");

    // no map, no vector and no uncounted array in the flat book
    in_rows = 0;
    static FlatBook fresh;
    need(std::is_trivially_copyable_v<FlatBook>, "Point 2: FlatBook holds something that asks for its own memory, for example a map or a vector. It should hold only Rows and single variables.");
    need(sizeof fresh <= in_rows + 256, "Point 2: FlatBook has " + std::to_string(sizeof fresh) + " bytes, but only " + std::to_string(in_rows) + " of them are in a Row. Everything that has more than two or three numbers belongs into a Row, otherwise nobody counts the looks.");
    by_hand<FlatBook>("FlatBook");

    // a long evening: both books must agree
    static MapBook map;
    static FlatBook flat;
    std::mt19937 dice(7);
    struct Lot { Side side; int price; std::uint32_t quantity; };
    std::vector<Lot> lots;
    long worst = 0;
    std::string where;
    auto counted = [&](const std::string& call, auto job) {
        looks = 0;
        auto result = job();
        if (looks > worst) {
            worst = looks;
            where = call;
        }
        return result;
    };
    for (int step = 0; step < 40'000; ++step) {
        // few levels, far apart: sometimes the book is almost empty
        const bool more = lots.empty() || (lots.size() < 30 && dice() % 2);
        Lot lot;
        if (more) {
            Side side = dice() % 2 ? Side::buy : Side::sell;
            int price = static_cast<int>(side == Side::buy ? dice() % 2'000 : 2'000 + dice() % 2'096);
            lot = {side, price, 1 + static_cast<std::uint32_t>(dice() % 500)};
            lots.push_back(lot);
            map.add(lot.side, lot.price, lot.quantity);
            counted("add", [&] { flat.add(lot.side, lot.price, lot.quantity); return 0; });
        } else {
            std::size_t i = dice() % lots.size();
            lot = lots[i];
            std::uint32_t out = dice() % 2 ? lot.quantity : 1 + static_cast<std::uint32_t>(dice() % lot.quantity);
            if (out == lot.quantity) lots.erase(lots.begin() + static_cast<std::ptrdiff_t>(i));
            else lots[i].quantity -= out;
            map.take(lot.side, lot.price, out);
            counted("take", [&] { flat.take(lot.side, lot.price, out); return 0; });
        }
        auto bid = counted("best_bid", [&] { return flat.best_bid(); });
        auto ask = counted("best_ask", [&] { return flat.best_ask(); });
        need(bid == map.best_bid() && ask == map.best_ask(),
             "After " + std::to_string(step + 1) + " random messages, the last one at price " + std::to_string(lot.price) + ", the two books disagree.\n    MapBook:  bid " + show(map.best_bid()) + ", ask " + show(map.best_ask()) + "\n    FlatBook: bid " + show(bid) + ", ask " + show(ask));
    }
    need(worst <= 8, "Point 2: FlatBook gives the right prices, but one call of " + where + " needed " + std::to_string(worst) + " looks. 8 are allowed, for every single call.\nIt walks over empty places. Which few numbers could tell you at once where the next full place is?");
    need(worst > 0, "FlatBook never looked at a Row. Keep the levels in a Row, so that the count is honest.");
    std::cout << "40,000 messages. The most expensive call needed " << worst << " looks." << std::endl;
}
