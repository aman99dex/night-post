#include "task.cpp"
#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string show(const Price& p) { return "bid " + std::to_string(p.bid) + ", ask " + std::to_string(p.ask) + ", quantity " + std::to_string(p.quantity); }

const std::vector<Price> prices = {{0, 0, 0}, {101, 102, 103}, {201, 202, 203}, {301, 302, 303}};

struct Count { long ways = 0, good = 0; bool first_try = false; std::size_t looks = 0; };

// Writes a few prices, then lets the reader read in every way that the rules allow.
// The writer never depends on the reader, so running it first loses nothing: the reader may still see every old value.
Count all_ways(std::size_t writes, bool reader_knows) {
    Count count;
    weak::picks.clear();
    for (;;) {
        weak::threads = {};
        weak::variables = 0;
        weak::pick_at = 0;
        weak::seen.clear();
        Board board;
        weak::me = 0;
        for (std::size_t i = 1; i <= writes; ++i) board.write(prices[i]);
        need(weak::trouble.empty(), weak::trouble);
        weak::me = 1;
        if (reader_knows) weak::threads[1].now = weak::threads[0].now; // for example, the reader was started after the last write
        const auto got = board.try_read();
        need(weak::trouble.empty(), weak::trouble);
        count.looks = std::max(count.looks, weak::seen.size());
        need(weak::seen.size() <= 40, "try_read should try once and then return, not run in a circle.");
        if (got) {
            ++count.good;
            bool whole = false;
            for (std::size_t i = 0; i <= writes; ++i) whole = whole || *got == prices[i];
            if (!whole) {
                std::string say = "Point 2: the reader accepted a price that nobody ever wrote: " + show(*got) + ".\nThe rules allow this. The reader saw these values, in this order:\n";
                for (const auto& s : weak::seen) say += "    " + s + "\n";
                need(false, say + "Is there a new number together with an old version? Then something is missing between the odd version and the numbers in write, or between the numbers and the second look in try_read.\nOr is there a new version, but not all of its numbers? Then the last store of write or the first load of try_read is too weak. An odd version always means that the writer is busy.");
            }
        }
        if (count.ways++ == 0) count.first_try = got == prices[writes]; // the first way sees only new values
        need(count.ways < 1'000'000, "There are more than a million ways to read this board. Three numbers and two looks at the version are enough.");
        // the next way: change the last pick that has something left
        while (!weak::picks.empty() && weak::picks.back().chosen + 1 == weak::picks.back().of) weak::picks.pop_back();
        if (weak::picks.empty()) return count;
        ++weak::picks.back().chosen;
    }
}

int main() {
    long ways = 0, good = 0;
    for (std::size_t writes : {1, 2, 3}) {
        const Count quiet = all_ways(writes, true);
        need(quiet.first_try && quiet.good == quiet.ways, "The writer has finished and the reader knows it, but try_read did not give the last price. When nobody writes, reading must always work.");
        const Count busy = all_ways(writes, false);
        need(busy.first_try, "The reader saw only the newest values, but try_read did not give the newest price.");
        need(busy.looks >= 5, "The reader has to look at the version twice and at the three numbers, all through weak::atomic. Otherwise the model cannot see what happens.");
        ways += busy.ways;
        good += busy.good;
    }
    need(weak::strongest == 0, "This is correct, but memory_order_seq_cst was used, on purpose or because no order was named. Name the weakest order that is enough in each place.");
    std::cout << ways << " ways to read the board. In " << good << " of them the reader took the price, and it was always a whole one." << std::endl;
}
