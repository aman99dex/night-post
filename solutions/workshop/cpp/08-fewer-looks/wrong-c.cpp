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
    auto it = std::ranges::find_if(plan, [now](const Time& t) { return t >= now; }); // a loop with a better name
    if (it == plan.end()) return std::nullopt;
    return *it;
}

// The `count` latest arrivals, latest first.
std::vector<Time> latest(std::vector<Time> arrivals, std::size_t count) {
    count = std::min(count, arrivals.size());
    std::ranges::partial_sort(arrivals, arrivals.begin() + static_cast<std::ptrdiff_t>(count), std::ranges::greater{});
    arrivals.resize(count);
    return arrivals;
}

// Every town once, in alphabetical order.
std::vector<std::string> towns_once(std::vector<std::string> towns) {
    std::ranges::sort(towns);
    auto extra = std::ranges::unique(towns);
    towns.erase(extra.begin(), extra.end());
    return towns;
}

// The numbers of the first `count` letters that are heavier than `limit`.
std::vector<int> first_heavy(const std::vector<Letter>& row, int limit, std::size_t count) {
    auto picked = row
        | std::views::filter([limit](const Letter& letter) { return letter.weigh() > limit; })
        | std::views::take(count)
        | std::views::transform(&Letter::number);
    // From g++ 14 on: return picked | std::ranges::to<std::vector>();
    std::vector<int> numbers;
    std::ranges::copy(picked, std::back_inserter(numbers));
    return numbers;
}
