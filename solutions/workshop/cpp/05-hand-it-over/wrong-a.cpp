#include "crate.h"
#include <cstddef>
#include <vector>

class Cart {
public:
    // The caller hands over a crate.
    void load(Crate crate) {
        weight_ += crate.weight;
        crates_.push_back(std::move(crate));
    }

    // Takes the last crate off the cart and gives it to the caller. The cart is not empty.
    Crate unload() {
        Crate last = std::move(crates_.back());
        crates_.pop_back();
        weight_ -= last.weight;
        return last;
    }

    int weight() const { return weight_; }
    std::size_t size() const { return crates_.size(); }

private:
    std::vector<Crate> crates_;
    int weight_ = 0;
};

// Keeps the crates that are heavier than the limit. The caller gives the crates away.
std::vector<Crate> only_heavy(std::vector<Crate> crates, int limit) {
    std::vector<Crate> heavy;
    // Looks like a move. On a const crate it is a copy.
    for (const Crate& crate : crates) {
        if (crate.weight > limit) heavy.push_back(std::move(crate));
    }
    return heavy;
}
