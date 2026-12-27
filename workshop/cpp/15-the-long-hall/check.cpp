#include "task.cpp"
#include <cstdlib>
#include <iostream>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
template <class Job>
long lines(Job job) {
    Cache::clear();
    job();
    return Cache::loads;
}

int main() {
    static_assert(sizeof(Cell<int>) == sizeof(int));
    // the map
    constexpr std::size_t side = 600;
    std::vector<Cell<int>> map;
    long long want = 0;
    for (std::size_t i = 0; i < side * side; ++i) {
        map.emplace_back(static_cast<int>(i % 1000));
        want += static_cast<long long>(i % 1000);
    }
    long long got = 0;
    long heights = lines([&] { got = sum_of_heights(map, side, side); });
    need(got == want, "sum_of_heights should be " + std::to_string(want) + ", but it is " + std::to_string(got) + ".");
    need(heights <= 24'000, "sum_of_heights is right, but it brought " + std::to_string(heights) + " lines from memory. 22,501 are enough. It jumps 600 numbers ahead at each step.");
    std::vector<Cell<int>> flat;
    for (int i = 1; i <= 6; ++i) flat.emplace_back(i * i);
    need(sum_of_heights(flat, 2, 3) == 91 && sum_of_heights(flat, 1, 6) == 91, "sum_of_heights should also work when rows and columns are different.");

    // the depot
    constexpr int parcels = 10'000;
    Depot depot;
    long long weight = 0;
    int in_zone = 0;
    for (int i = 0; i < parcels; ++i) {
        int w = 100 + i % 77, z = i % 13;
        weight += w;
        in_zone += z == 5;
        depot.add(w, z, "parcel " + std::to_string(i) + ", handle with care");
    }
    need(depot.size() == parcels, "The depot should hold 10,000 parcels, but size() is " + std::to_string(depot.size()) + ".");
    int count = 0;
    long total = lines([&] { got = depot.total_weight(); });
    long zone = lines([&] { count = depot.count_in_zone(5); });
    need(got == weight, "total_weight should be " + std::to_string(weight) + ", but it is " + std::to_string(got) + ".");
    need(count == in_zone, "count_in_zone(5) should be " + std::to_string(in_zone) + ", but it is " + std::to_string(count) + ".");
    need(total >= 600 && zone >= 600, "10,000 numbers fill at least 625 lines, but fewer were read. Keep the numbers in Cell<int> and add them up by reading them, so that the count is honest.");
    need(total <= 1'400, "total_weight is right, but it brought " + std::to_string(total) + " lines for 10,000 numbers. Most bytes in those lines are not weights.");
    need(zone <= 1'400, "count_in_zone is right, but it brought " + std::to_string(zone) + " lines for 10,000 numbers. Most bytes in those lines are not zones.");
    for (int i : {0, 1, 4'999, 9'999}) {
        std::string note = "parcel " + std::to_string(i) + ", handle with care";
        need(depot.note(static_cast<std::size_t>(i)) == note, "The note of parcel " + std::to_string(i) + " should be \"" + note + "\", but it is \"" + depot.note(static_cast<std::size_t>(i)) + "\".");
    }
    std::cout << "Lines from memory: " << heights << " for the map (before: 360,000), " << total << " for the weights and " << zone << " for the zones (before: 10,000)." << std::endl;
}
