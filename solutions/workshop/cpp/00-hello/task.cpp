#include <vector>

// The average weight of a cart load.
double average(const std::vector<int>& weights) {
    if (weights.empty()) return 0;
    double sum = 0;
    for (int w : weights) sum += w;
    return sum / static_cast<double>(weights.size());
}
