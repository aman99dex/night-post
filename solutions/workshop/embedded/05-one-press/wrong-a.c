#include "board.h"

// Believe the first change, then look away for 20 milliseconds. Fast, but every spark is a press.
typedef struct {
    bool down;
    bool moved;
    uint32_t since;
} button_t;

void button_init(button_t *b) {
    *b = (button_t){0};
}

event_t button_update(button_t *b, bool pin_high, uint32_t now_ms) {
    if (b->moved && now_ms - b->since < 20) return NOTHING;
    if (b->down == !pin_high) return NOTHING;
    b->down = !pin_high;
    b->moved = true;
    b->since = now_ms;
    return b->down ? PRESSED : RELEASED;
}
