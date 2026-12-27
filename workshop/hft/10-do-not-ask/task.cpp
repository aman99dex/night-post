#include "num.h"
#include <array>
#include <cstddef>
#include <vector>

struct Trade {
    Num side; // 'B' or 'S'
    Num quantity;
};

// Bought minus sold.
Num net(const std::vector<Trade>& trades) {
    Num sum = 0;
    for (const Trade& t : trades) {
        if (t.side == 'B') sum += t.quantity;
        else sum -= t.quantity;
    }
    return sum;
}

// x, but not below low and not above high.
Num clamp(Num x, Num low, Num high) {
    if (x < low) return low;
    if (x > high) return high;
    return x;
}

// How many of the stairs are at most this price? The stairs are sorted.
std::size_t level(const std::array<Num, 64>& stairs, Num price) {
    std::size_t count = 0;
    while (count < 64 && stairs[count] <= price) ++count;
    return count;
}
