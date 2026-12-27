#include "task.cpp"
#include <array>
#include <cstdlib>
#include <iostream>
#include <list>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

struct Clock {
    long weight() const { return 900; }
    int layers() const { return 3; }
};
struct Cloud {};                                             // no weight at all
struct Poem { std::string weight() const { return "heavy"; } }; // a weight, but no number
struct Feather { double weight() const { return 0.4; } };     // a number, but not a whole one
struct Cat { int weight() { return 4000; } };                 // weighing changes the cat: not for const objects
struct Egg { int layers() const { return 2; } };              // layers, but no weight
struct Vase { int weight() const { return 700; } std::string layers() const { return "two"; } };

// Asks for the total, if total_weight accepts this row at all. -1 means that it does not.
template <class Row>
long long total(Row&& row) {
    if constexpr (requires { total_weight(row); }) return total_weight(row);
    else return -1;
}
template <class T>
std::string cart(const T& thing) {
    if constexpr (requires { cart_for(thing); }) return cart_for(thing);
    else return "no cart";
}

int main() {
    need(!Weighable<Cloud>, "A Cloud has no weight(), but Weighable<Cloud> says yes.");
    need(Weighable<Crate> && Weighable<Clock>, "A Crate and a Clock have weight() and it gives a whole number, but Weighable says no to one of them.");
    need(!Weighable<Poem>, "The weight() of a Poem is a text, but Weighable<Poem> says yes. Look at the result, not only at the name.");
    need(!Weighable<Feather>, "The weight() of a Feather is a double, but Weighable<Feather> says yes. It should be a whole number.");
    need(!Weighable<Cat>, "The weight() of a Cat cannot be called on a const Cat, but Weighable<Cat> says yes.");

    need(Fragile<Clock>, "A Clock has weight() and layers(), but Fragile<Clock> says no.");
    need(!Fragile<Crate>, "A Crate has no layers(), but Fragile<Crate> says yes.");
    need(!Fragile<Egg>, "An Egg has layers() but no weight(), and Fragile<Egg> says yes. Something fragile must also be Weighable.");
    need(!Fragile<Vase>, "The layers() of a Vase is a text, but Fragile<Vase> says yes.");

    need(total(std::vector<Crate>{{5}, {6}}) == 11, "total_weight of two crates with 5 and 6 should be 11.");
    need(total(std::list<Clock>(3)) != -1, "total_weight does not accept a std::list of clocks. It should take any row of Weighable things.");
    need(total(std::list<Clock>(3)) == 2700, "total_weight of three clocks with 900 each should be 2700, but it is " + std::to_string(total(std::list<Clock>(3))) + ".");
    const std::array<Crate, 3> fixed{{{1}, {2}, {3}}};
    need(total(fixed) == 6, "total_weight of a const std::array with 1, 2 and 3 should be 6, and -1 means it was refused. It gave " + std::to_string(total(fixed)) + ".");
    std::vector<Crate> crates{{10}, {200}, {30}};
    auto light = crates | std::views::filter([](const Crate& c) { return c.weight() < 100; });
    need(total(light) != -1, "total_weight does not accept a filtered view. A filter cannot be walked when it is const, so take the row as Row&& and not as const Row&.");
    need(total(light) == 40, "total_weight of a filtered row with 10 and 30 should be 40, but it is " + std::to_string(total(light)) + ".");
    need(total(std::vector<Crate>{{2'000'000'000}, {2'000'000'000}}) == 4'000'000'000, "Two crates with 2,000,000,000 each should give 4,000,000,000. Keep the sum in a long long.");

    // These lines only ask whether a call would be allowed.
    auto takes = []<class Row>(Row row) { return requires { total_weight(row); }; };
    need(!takes(std::vector<Cloud>(2)), "total_weight says that it accepts a row of clouds, and would then fail somewhere inside. Write the condition into its first lines.");
    need(!takes(std::vector<Poem>(2)) && !takes(5), "total_weight should refuse a row of poems, and also a plain number.");

    need(cart(Crate{5}) == "open cart", "A crate should go on the \"open cart\", but it gets: " + cart(Crate{5}) + ".");
    need(cart(Clock{}) != "no cart", "Both versions of cart_for fit a Clock, and the compiler cannot say which one is stricter. Build Fragile on top of Weighable, with &&.");
    need(cart(Clock{}) == "padded cart", "A clock is fragile and should go on the \"padded cart\", but it gets: " + cart(Clock{}) + ".");
    need(cart(Cloud{}) == "no cart", "A cloud has no weight and should get no cart, but it gets: " + cart(Cloud{}) + ".");
}
