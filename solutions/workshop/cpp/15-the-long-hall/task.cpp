#include "cache.h"
#include <cstddef>
#include <string>
#include <vector>

// All parcels of the hall. Place i in each vector belongs to parcel i.
class Depot {
public:
    void add(int weight, int zone, const std::string& note) {
        weights_.emplace_back(weight);
        zones_.emplace_back(zone);
        notes_.push_back(note);
    }
    std::size_t size() const { return weights_.size(); }
    std::string note(std::size_t i) const { return notes_[i]; }

    long long total_weight() const {
        long long sum = 0;
        for (const auto& weight : weights_) sum += weight;
        return sum;
    }
    int count_in_zone(int wanted) const {
        int count = 0;
        for (const auto& zone : zones_) count += zone == wanted;
        return count;
    }

private:
    std::vector<Cell<int>> weights_;
    std::vector<Cell<int>> zones_;
    std::vector<std::string> notes_;
};

// The map of the valley. In memory, row 0 comes first, then row 1, and so on.
long long sum_of_heights(const std::vector<Cell<int>>& map, std::size_t rows, std::size_t columns) {
    long long sum = 0;
    for (std::size_t r = 0; r < rows; ++r) {
        for (std::size_t c = 0; c < columns; ++c) sum += map[r * columns + c];
    }
    return sum;
}
