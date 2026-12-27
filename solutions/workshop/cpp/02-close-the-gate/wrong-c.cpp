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

// Lets a cart in and returns how many crates it brought.
int let_in(Gate& gate, const Cart& cart, int limit) {
    OpenGate{gate}; // no name: it dies at the end of this line
    if (cart.crates == 0) return 0; // nothing to do, send it home
    if (cart.weight > limit) throw TooHeavy();
    gate.drive_through();
    return cart.crates;
}
