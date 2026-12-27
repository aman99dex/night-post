#include "gate.h"

class OpenGate {
public:
    explicit OpenGate(Gate& gate) : gate_(gate) { gate_.open(); }
    ~OpenGate() { gate_.close(); }
    OpenGate(const OpenGate&) = delete;
    OpenGate& operator=(const OpenGate&) = delete;

private:
    Gate& gate_;
};

// Catches the exception by hand, and forgets the early return.
int let_in(Gate& gate, const Cart& cart, int limit) {
    gate.open();
    try {
        if (cart.crates == 0) return 0;
        if (cart.weight > limit) throw TooHeavy();
        gate.drive_through();
    } catch (...) {
        gate.close();
        throw;
    }
    gate.close();
    return cart.crates;
}
