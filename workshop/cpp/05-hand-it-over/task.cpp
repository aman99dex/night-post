#include "crate.h"
#include <cstddef>
#include <vector>

class Cart {
public:
    // The caller hands over a crate.
    void load(Crate crate) {
        crates_.push_back(crate);
        weight_ += crate.weight;
    }

    // Takes the last crate off the cart and gives it to the caller. The cart is not empty.
    Crate unload() {
        Crate last = crates_.back();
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
    for (const Crate& crate : crates) {
        if (crate.weight > limit) heavy.push_back(crate);
    }
    return heavy;
}
