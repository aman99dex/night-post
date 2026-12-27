#include "cache.h"
#include <memory>
#include <cstddef>
#include <string>
#include <vector>

struct Parcel {
    Cell<int> weight;
    Cell<int> zone;
    std::string note;
};

// All parcels of the hall.
class Depot {
public:
    void add(int weight, int zone, const std::string& note) {
        parcels_.push_back(std::make_unique<Parcel>(Parcel{weight, zone, note}));
    }
    std::size_t size() const { return parcels_.size(); }
    std::string note(std::size_t i) const { return parcels_[i]->note; }

    long long total_weight() const {
        long long sum = 0;
        for (const auto& p : parcels_) sum += p->weight;
        return sum;
    }
    int count_in_zone(int zone) const {
        int count = 0;
        for (const auto& p : parcels_) count += p->zone == zone;
        return count;
    }

private:
    // The vector is small now, but every number is behind a pointer.
    std::vector<std::unique_ptr<Parcel>> parcels_;
};

// The map of the valley. In memory, row 0 comes first, then row 1, and so on.
long long sum_of_heights(const std::vector<Cell<int>>& map, std::size_t rows, std::size_t columns) {
    long long sum = 0;
    for (std::size_t r = 0; r < rows; ++r) {
        for (std::size_t c = 0; c < columns; ++c) sum += map[r * columns + c];
    }
    return sum;
}
