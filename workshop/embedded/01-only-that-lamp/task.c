#include "board.h"

void lamp_on(int n) {
    PANEL = 1u << n;
}

void lamp_off(int n) {
    PANEL = 0u << n;
}

void lamp_toggle(int n) {
    PANEL = !(PANEL >> n);
}

bool lamp_is_on(int n) {
    return PANEL == 1u << n;
}

void pump_speed(uint32_t level) {
    PANEL = level << 8;
}
