#include "board.h"

typedef struct {
    bool down;       // what we believe
    bool seen;       // what the pin said last
    uint32_t since;  // when it began to say so
} button_t;

void button_init(button_t *b) {
    *b = (button_t){0};
}

event_t button_update(button_t *b, bool pin_high, uint32_t now_ms) {
    bool low = !pin_high;
    if (low != b->seen) {
        b->seen = low;
        b->since = now_ms;
    }
    if (b->seen == b->down || now_ms - b->since < 20) return NOTHING;
    b->down = b->seen;
    return b->down ? PRESSED : RELEASED;
}
