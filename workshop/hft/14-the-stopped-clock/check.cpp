#include "count_new.h"
#include "task.cpp"
#include <algorithm>
#include <iostream>
#include <random>
#include <string>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string text(std::uint64_t n) {
    std::string s = std::to_string(n);
    for (std::size_t i = s.size(); i > 3; i -= 3) s.insert(i - 3, ",");
    return s;
}
bool close(std::uint64_t got, std::uint64_t want) { return got >= want && got - want <= want / 32; }

// The exact answer, from a sorted list.
std::uint64_t exact(const std::vector<std::uint64_t>& sorted, std::uint32_t part) {
    const std::uint64_t place = (sorted.size() * std::uint64_t{part} + 999'999) / 1'000'000;
    return sorted[place ? place - 1 : 0];
}
const std::uint32_t parts[] = {0, 1, 10'000, 250'000, 500'000, 900'000, 990'000, 999'000, 999'900, 1'000'000};

void compare(const Histogram& h, std::vector<std::uint64_t> all, const std::string& what) {
    std::ranges::sort(all);
    need(h.count() == all.size(), what + ": count() should be " + text(all.size()) + ", but it is " + text(h.count()) + ".");
    for (std::uint32_t part : parts) {
        const auto got = h.value_at(part), want = exact(all, part);
        need(close(got, want), what + ": value_at(" + text(part) + ") should be " + text(want) + ", or up to 1/32 more. It is " + text(got) + ".");
    }
}

int main() {
    // 1: sizes
    need(sizeof(Histogram) <= 16'384, "Point 1: a Histogram has " + text(sizeof(Histogram)) + " bytes. 16,384 are allowed.");
    std::vector<std::uint64_t> sizes;
    for (std::uint64_t t = 0; t < 5'000; ++t) sizes.push_back(t);
    for (int bit = 12; bit < 64; ++bit) {
        const std::uint64_t t = std::uint64_t{1} << bit;
        for (std::uint64_t more : {std::uint64_t{0}, std::uint64_t{1}, t / 3, t / 2 + 7, t - 1}) sizes.push_back(t + more);
    }
    for (std::uint64_t t : sizes) {
        Histogram h;
        const long before = requests;
        h.record(t);
        const auto got = h.value_at(1'000'000);
        const long asked = requests - before;
        if (asked) need(false, "Point 1: record or value_at asked for new memory.");
        if (!close(got, t)) need(false, "Point 1: one letter took " + text(t) + " ns. The histogram says " + text(got) + " ns. It may say up to " + text(t / 32) + " more, and never less.");
    }

    // 2: places
    need(Histogram{}.value_at(500'000) == 0, "Point 2: value_at of an empty histogram should be 0, but it is " + text(Histogram{}.value_at(500'000)) + ".");
    {
        Histogram h;
        for (std::uint64_t t = 1; t <= 10; ++t) h.record(t);
        need(h.value_at(500'000) == 5, "Point 2: the times 1 to 10 were measured. The median is 5, because 5 of 10 are not greater. value_at(500,000) gave " + text(h.value_at(500'000)) + ".");
        need(h.value_at(510'000) == 6, "Point 2: the times 1 to 10 were measured. 51% of them are 5.1 letters, so the sixth is needed. value_at(510,000) should be 6, but it is " + text(h.value_at(510'000)) + ".");
        need(h.value_at(999'000) == 10, "Point 2: the times 1 to 10 were measured. value_at(999,000) should be 10, but it is " + text(h.value_at(999'000)) + ". Is the number of the place rounded up?");
        need(h.value_at(1) == 1 && h.value_at(0) == 1, "Point 2: the times 1 to 10 were measured. value_at(1) and value_at(0) should be the smallest time, 1.");
    }
    std::mt19937_64 dice(2);
    {
        Histogram h;
        std::vector<std::uint64_t> all;
        for (int i = 0; i < 30'000; ++i) {
            std::uint64_t t = 400 + dice() % 300;
            if (dice() % 50 == 0) t += dice() % 20'000;
            if (dice() % 2'000 == 0) t += dice() % 9'000'000;
            h.record(t);
            all.push_back(t);
        }
        compare(h, all, "Point 2, 30,000 letters");
    }

    // 3: the schedule
    {
        Histogram h;
        h.record_on_schedule(1'000, 100);
        need(h.count() == 10, "Point 3: a letter took 1,000 ns and one should leave every 100 ns. That makes 10 entries: 1,000, 900, 800 and so on down to 100. count() is " + text(h.count()) + ".");
        compare(h, {100, 200, 300, 400, 500, 600, 700, 800, 900, 1000}, "Point 3, one letter of 1,000 ns with an interval of 100");
        Histogram edge;
        edge.record_on_schedule(99, 100);
        edge.record_on_schedule(100, 100);
        edge.record_on_schedule(199, 100);
        need(edge.count() == 3, "Point 3: with an interval of 100, the times 99, 100 and 199 give one entry each. A second one would be smaller than the interval. count() is " + text(edge.count()) + ".");
        edge.record_on_schedule(5'000, 0);
        need(edge.count() == 4, "Point 3: an interval of 0 means no schedule, so there is one entry.");
    }
    // The night of the ship: one letter every millisecond, each takes 50 microseconds, and one of them a whole second.
    Histogram naive, honest;
    std::vector<std::uint64_t> all;
    for (int i = 0; i < 1'000; ++i) {
        const std::uint64_t t = i == 500 ? 1'000'000'000 : 50'000;
        naive.record(t);
        honest.record_on_schedule(t, 1'000'000);
        for (std::uint64_t left = t;; left -= 1'000'000) {
            all.push_back(left);
            if (left < 2'000'000) break;
        }
    }
    compare(honest, all, "Point 3, one letter in 1,000 took a second");
    std::cout << "One letter in 1,000 took a whole second, and one should leave every millisecond.\n"
              << "    without the schedule, 99% of the letters needed at most " << text(naive.value_at(990'000)) << " ns\n"
              << "    with the schedule,    99% of the letters needed at most " << text(honest.value_at(990'000)) << " ns" << std::endl;
}
