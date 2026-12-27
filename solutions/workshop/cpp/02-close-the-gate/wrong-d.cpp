#include "gate.h"

// Holds the gate open for as long as this object lives.
class OpenGate {
public:
    explicit OpenGate(Gate& gate) : gate_(gate) { gate_.open(); }
    ~OpenGate() { gate_.close(); }
    OpenGate(const OpenGate&) = delete;
    OpenGate& operator=(const OpenGate&) = delete;

private:
    Gate& gate_;
};

// The guard exists, but nobody uses it. Every way out closes the gate by hand.
int let_in(Gate& gate, const Cart& cart, int limit) {
    gate.open();
    if (cart.crates == 0) {
        gate.close();
        return 0;
    }
    if (cart.weight > limit) {
        gate.close();
        throw TooHeavy();
    }
    gate.drive_through();
    gate.close();
    return cart.crates;
}
