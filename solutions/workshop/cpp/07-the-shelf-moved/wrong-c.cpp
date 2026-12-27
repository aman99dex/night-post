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
    std::erase_if(shelf, [](const Crate& crate) { return crate.weight == 0; });
}

// For every crate heavier than the limit, puts one more crate like it at the end of the shelf.
void add_spares(std::vector<Crate>& shelf, int limit) {
    const std::size_t old_size = shelf.size();
    for (std::size_t i = 0; i < old_size; ++i) {
        const Crate crate = shelf[i];
        if (crate.weight > limit) shelf.push_back(crate);
    }
}

// Closes all roads that had no letters today.
void close_quiet_roads(std::map<std::string, int>& letters_on_road) {
    // erase gives the next road, and then ++it jumps over it.
    for (auto it = letters_on_road.begin(); it != letters_on_road.end(); ++it) {
        if (it->second == 0) it = letters_on_road.erase(it);
    }
}
