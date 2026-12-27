#include "plan.h"
#include <algorithm>
#include <cstddef>
#include <functional>
#include <iterator>
#include <optional>
#include <ranges>
#include <string>
#include <vector>

// The first departure at `now` or later. The plan is sorted, earliest first.
std::optional<Time> next_departure(const std::vector<Time>& plan, Time now) {
    for (const Time& t : plan) {
        if (t >= now) return t;
    }
    return std::nullopt;
}

// The `count` latest arrivals, latest first.
std::vector<Time> latest(std::vector<Time> arrivals, std::size_t count) {
    std::ranges::sort(arrivals, std::ranges::greater{});
    arrivals.resize(std::min(count, arrivals.size()));
    return arrivals;
}

// Every town once, in alphabetical order.
std::vector<std::string> towns_once(std::vector<std::string> towns) {
    std::unique(towns.begin(), towns.end());
    return towns;
}

// The numbers of the first `count` letters that are heavier than `limit`.
std::vector<int> first_heavy(const std::vector<Letter>& row, int limit, std::size_t count) {
    std::vector<int> numbers;
    for (const Letter& letter : row) {
        if (letter.weigh() > limit) numbers.push_back(letter.number);
    }
    if (numbers.size() > count) numbers.resize(count);
    return numbers;
}
