#include <cstddef>
#include <map>
#include <string>
#include <vector>

struct Crate {
    int number;
    int weight;
};

// Takes every empty crate (weight 0) off the shelf. The others keep their order.
void remove_empty(std::vector<Crate>& shelf) {
    for (std::size_t i = 0; i < shelf.size(); ++i) {
        if (shelf[i].weight == 0) shelf.erase(shelf.begin() + static_cast<std::ptrdiff_t>(i));
    }
}

// For every crate heavier than the limit, puts one more crate like it at the end of the shelf.
void add_spares(std::vector<Crate>& shelf, int limit) {
    for (const Crate& crate : shelf) {
        if (crate.weight > limit) shelf.push_back(crate);
    }
}

// Closes all roads that had no letters today.
void close_quiet_roads(std::map<std::string, int>& letters_on_road) {
    for (const auto& [road, letters] : letters_on_road) {
        if (letters == 0) letters_on_road.erase(road);
    }
}
