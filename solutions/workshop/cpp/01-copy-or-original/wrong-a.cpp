#include "letter.h"
#include <vector>

// Puts one more stamp on this letter.
void stamp(Letter& letter) {
    letter.stamps += 1;
}

// Rain came into the bag. Every letter in it is heavier by this many grams.
void soak(std::vector<Letter>& bag, int grams) {
    for (auto& letter : bag) letter.weight += grams;
}

// The bag is not copied any more, but each letter still is.
int total_weight(const std::vector<Letter>& bag) {
    int sum = 0;
    for (auto letter : bag) sum += letter.weight;
    return sum;
}
