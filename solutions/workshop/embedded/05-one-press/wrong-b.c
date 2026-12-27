#include "board.h"

// Counts calls instead of time.
typedef struct {
    bool down;
    int calls;
} button_t;

void button_init(button_t *b) {
    *b = (button_t){0};
}

event_t button_update(button_t *b, bool pin_high, uint32_t now_ms) {
    (void)now_ms;
    if (b->down == !pin_high) b->calls = 0;
    else if (++b->calls > 20) {
        b->calls = 0;
        b->down = !b->down;
        return b->down ? PRESSED : RELEASED;
    }
    return NOTHING;
}
