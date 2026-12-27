#include "task.cpp"
#include <iostream>

int bad = 0;

void expect(const char* what, double got, double want) {
    if (got == want) return;
    std::cout << what << " gave " << got << ", but it should be " << want << std::endl;
    bad = 1;
}

int main() {
    expect("average({4, 4})", average({4, 4}), 4);
    expect("average({2, 3})", average({2, 3}), 2.5);
    expect("average({1, 0, 0, 0})", average({1, 0, 0, 0}), 0.25);
    expect("average({})", average({}), 0);
    return bad;
}
