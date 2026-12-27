#include <vector>

// The average weight of a cart load.
double average(const std::vector<int>& weights) {
    int sum = 0;
    for (int w : weights) sum += w;
    int count = static_cast<int>(weights.size());
    if (count == 0) return 0;
    return sum / count;
}
