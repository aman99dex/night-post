#include "task.cpp"
#include <iostream>

int bad = 0;

void expect(std::uint32_t price, std::uint32_t quantity, std::uint64_t want) {
    const std::uint64_t got = value_of(price, quantity);
    if (got == want) return;
    std::cout << "value_of(" << price << ", " << quantity << ") gave " << got << ", but it should be " << want << std::endl;
    if (got == want % 4'294'967'296) std::cout << "    The two numbers differ by a multiple of 4,294,967,296. That is how many values fit into 32 bits." << std::endl;
    bad = 1;
}

int main() {
    expect(3, 5, 15);
    expect(0, 7, 0);
    expect(200'000, 50'000, 10'000'000'000);
    expect(4'294'967'295, 4'294'967'295, 18'446'744'065'119'617'025u);
    return bad;
}
