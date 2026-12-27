#include "board.h"

static bool confirmed(const slot_t *s) { return s->confirmed == 0; }

static bool may_start(const slot_t *s) {
    if (s->magic != SLOT_MAGIC) return false;
    if (s->size == 0 || s->size > SLOT_SPACE) return false;  // before anybody uses it
    if (crc32(s->program, s->size) != s->crc) return false;
    return true;
}

int boot_choose(void) {
    int best = -1;
    for (int n = 0; n < 2; n++)
        if (may_start(slot(n)) && (best < 0 || slot(n)->version > slot(best)->version)) best = n;
    if (best < 0) return -1;
    const slot_t *s = slot(best);
    if (!confirmed(s)) {
        uint32_t left = s->tries & 7u;
        if (left == 0) return -1;  // and the good old program?
        flash_clear(&s->tries, left & (0u - left));  // the lowest 1, before the program can crash
    }
    return best;
}
