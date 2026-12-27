#include "board.h"

void lamp_on(int n) {
    PANEL |= 1u << n;
}

void lamp_off(int n) {
    PANEL &= ~(1u << n);
}

void lamp_toggle(int n) {
    PANEL ^= 1u << n;
}

bool lamp_is_on(int n) {
    return PANEL >> n & 1u;
}

void pump_speed(uint32_t level) {
    if (level > 7) level = 7;
    PANEL &= ~(7u << 8);
    PANEL |= level << 8;
}
