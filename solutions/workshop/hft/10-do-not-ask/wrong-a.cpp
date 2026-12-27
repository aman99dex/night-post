#include "num.h"
#include <algorithm>
#include <array>
#include <cstddef>
#include <vector>

struct Trade {
    Num side; // 'B' or 'S'
    Num quantity;
};

// a when yes, b when no. Both are calculated.
Num pick(Yes yes, Num a, Num b) { return b + (a - b) * yes.num(); }

// Bought minus sold.
Num net(const std::vector<Trade>& trades) {
    Num sum = 0;
    for (const Trade& t : trades) sum += t.quantity * (2 * (t.side == 'B').num() - 1);
    return sum;
}

// x, but not below low and not above high.
Num clamp(Num x, Num low, Num high) {
    return std::clamp(x, low, high); // the questions are inside
}

// How many of the stairs are at most this price? The stairs are sorted.
std::size_t level(const std::array<Num, 64>& stairs, Num price) {
    std::size_t count = 0; // so many are certainly small enough
    for (std::size_t half = 32; half > 0; half /= 2) {
        count += half * static_cast<std::size_t>((stairs[count + half - 1] <= price).num());
    }
    return count + static_cast<std::size_t>((stairs[count] <= price).num());
}
