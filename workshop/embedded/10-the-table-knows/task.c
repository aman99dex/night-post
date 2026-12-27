#include "board.h"

state_t engine_next(state_t now, int event) {
    switch (event) {
    case START:
        burner(true);
        return HEATING;
    case HOT:
        valve(true);
        return RUNNING;
    case STOP:
        valve(false);
        burner(false);
        return COLD;
    case LEAK:
        valve(false);
        burner(false);
        horn();
        return FAULT;
    case RESET:
        return COLD;
    }
    return now;
}
