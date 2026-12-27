#include "task.cpp"
#include <cstdlib>
#include <iostream>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

int main() {
    Letter one("Mill End", 20);
    stamp(one);
    need(one.stamps != 0, "stamp(letter) was called, but the letter still has 0 stamps. Did a copy get the stamp?");
    stamp(one);
    need(one.stamps == 2, "After two calls of stamp the letter should have 2 stamps, but it has " + std::to_string(one.stamps) + ".");

    std::vector<Letter> bag;
    bag.reserve(3);
    bag.emplace_back("Mill End", 20);
    bag.emplace_back("Low Bridge", 30);
    bag.emplace_back("Crow Hill", 50);
    soak(bag, 5);
    need(bag[0].weight != 20, "soak(bag, 5) was called, but the first letter still weighs 20. The loop changed something else.");
    need(bag[0].weight == 25 && bag[1].weight == 35 && bag[2].weight == 55, "After soak(bag, 5) the weights should be 25, 35 and 55.");

    const std::vector<Letter>& sealed = bag; // this name for the bag allows reading only
    Letter::copies = 0;
    int sum = total_weight(sealed);
    int copies = Letter::copies;
    need(sum == 115, "total_weight should be 115, but it is " + std::to_string(sum) + ".");
    need(copies == 0, "total_weight is right, but it copied " + std::to_string(copies) + " letters to weigh a bag of 3. It should copy none.");
}
