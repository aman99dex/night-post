#include <concepts>
#include <ranges>
#include <string>
#include <vector>

struct Crate {
    int grams;
    int weight() const { return grams; }
};

// Something that can go on the scale.
template <class T>
concept Weighable = true;

// Something that can go on the scale and also needs soft layers around it.
template <class T>
concept Fragile = false;

// The weight of all things in a row.
long long total_weight(const std::vector<Crate>& things) {
    long long sum = 0;
    for (const auto& thing : things) sum += thing.weight();
    return sum;
}

// Which cart takes this thing?
template <Weighable T>
std::string cart_for(const T&) {
    return "open cart";
}
