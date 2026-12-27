#include "board.h"

// Waits 20 milliseconds after the first change, but does not ask what happened in between.
typedef struct {
    bool down;
    bool waiting;
    uint32_t since;
} button_t;

void button_init(button_t *b) {
    *b = (button_t){0};
}

event_t button_update(button_t *b, bool pin_high, uint32_t now_ms) {
    if (!b->waiting) {
        if (b->down == !pin_high) return NOTHING;
        b->waiting = true;
        b->since = now_ms;
    }
    if (now_ms - b->since < 20) return NOTHING;
    b->waiting = false;
    if (b->down == !pin_high) return NOTHING;
    b->down = !pin_high;
    return b->down ? PRESSED : RELEASED;
}
