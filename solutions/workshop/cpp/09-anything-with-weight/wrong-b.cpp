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
concept Weighable = requires(const T& thing) {
    { thing.weight() } -> std::integral;
};

// Something that can go on the scale and also needs soft layers around it.
template <class T>
concept Fragile = requires(const T& thing) { // the same rules, but not built on Weighable
    { thing.weight() } -> std::integral;
    { thing.layers() } -> std::integral;
};

// The weight of all things in a row.
template <std::ranges::input_range Row>
    requires Weighable<std::ranges::range_value_t<Row>>
long long total_weight(Row&& things) {
    long long sum = 0;
    for (const auto& thing : things) sum += thing.weight();
    return sum;
}

// Which cart takes this thing?
template <Weighable T>
std::string cart_for(const T&) {
    return "open cart";
}
template <Fragile T>
std::string cart_for(const T&) {
    return "padded cart";
}
