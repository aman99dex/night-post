#include "task.cpp"
#include <cstdlib>
#include <iostream>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

int main() {
    // next_departure
    std::vector<Time> plan;
    for (int i = 0; i < 10'000; ++i) plan.push_back(Time{i * 3});
    for (int now : {0, 1, 2, 3, 14'999, 15'000, 29'996, 29'997}) {
        Time::looks = 0;
        auto got = next_departure(plan, Time{now});
        long looks = Time::looks;
        int want = (now + 2) / 3 * 3;
        need(got.has_value(), "next_departure at minute " + std::to_string(now) + " found nothing, but there is a coach at " + std::to_string(want) + ".");
        need(got->minutes == want, "next_departure at minute " + std::to_string(now) + " gave " + std::to_string(got->minutes) + ", but it should give " + std::to_string(want) + ".");
        need(looks <= 20, "next_departure at minute " + std::to_string(now) + " is right, but it compared " + std::to_string(looks) + " times. The plan is sorted, so 20 are plenty.");
    }
    need(!next_departure(plan, Time{29'998}), "After the last coach next_departure should give std::nullopt.");
    need(!next_departure({}, Time{5}), "With an empty plan next_departure should give std::nullopt.");

    // latest
    std::vector<Time> arrivals;
    for (int i = 0; i < 10'000; ++i) arrivals.push_back(Time{(i * 7919) % 10'007});
    std::vector<int> all;
    for (const Time& t : arrivals) all.push_back(t.minutes);
    std::sort(all.rbegin(), all.rend());
    Time::looks = 0;
    auto top = latest(arrivals, 5);
    long looks = Time::looks;
    need(top.size() == 5, "latest(arrivals, 5) should give 5 times, but it gave " + std::to_string(top.size()) + ".");
    for (std::size_t i = 0; i < 5; ++i) need(top[i].minutes == all[i], "latest(arrivals, 5) has " + std::to_string(top[i].minutes) + " at place " + std::to_string(i) + ", but it should be " + std::to_string(all[i]) + ".");
    need(looks <= 40'000, "latest is right, but it compared " + std::to_string(looks) + " times to find 5 of 10,000 times. It put all the others in order too. 40,000 are plenty.");
    need(latest({Time{4}, Time{9}}, 5).size() == 2, "latest should give 2 times when there are only 2.");

    // towns_once
    auto towns = towns_once({"Mill End", "Crow Hill", "Mill End", "Ash", "Crow Hill", "Crow Hill", "Mill End"});
    std::string said;
    for (const auto& t : towns) said += (said.empty() ? "" : ", ") + t;
    need(said == "Ash, Crow Hill, Mill End", "towns_once should give \"Ash, Crow Hill, Mill End\", but it gave \"" + said + "\".");
    need(towns_once({}).empty(), "towns_once of nothing should be nothing.");

    // first_heavy
    std::vector<Letter> row;
    for (int i = 0; i < 10'000; ++i) row.push_back(Letter{i, i % 10 == 9 ? 80 : 20});
    Letter::weighed = 0;
    auto heavy = first_heavy(row, 50, 3);
    long weighed = Letter::weighed;
    need(heavy == std::vector<int>{9, 19, 29}, "first_heavy(row, 50, 3) should give the letters 9, 19 and 29.");
    need(weighed <= 100, "first_heavy is right, but it weighed " + std::to_string(weighed) + " letters. The third heavy one is at place 29. Stop there, or a little later.");
    need(first_heavy(row, 90, 3).empty(), "first_heavy should give nothing when no letter is heavy enough.");
}
