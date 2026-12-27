#include "board.h"

typedef struct {
    bool low;
} button_t;

void button_init(button_t *b) {
    b->low = false;
}

event_t button_update(button_t *b, bool pin_high, uint32_t now_ms) {
    (void)now_ms;
    bool low = !pin_high;
    if (low == b->low) return NOTHING;
    b->low = low;
    return low ? PRESSED : RELEASED;
}
