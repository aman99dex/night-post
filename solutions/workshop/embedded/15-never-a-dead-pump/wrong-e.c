#include "board.h"
static bool ok(const slot_t *s) {
    return s->magic == SLOT_MAGIC && s->size && s->size <= SLOT_SPACE && crc32(s->program, s->size) == s->crc && (s->confirmed != 0xFFFFFFFF || (s->tries & 7));
}
int boot_choose(void) {
    int best = -1;
    for (int i = 0; i < 2; i++) if (ok(slot(i)) && (best < 0 || slot(i)->version > slot(best)->version)) best = i;
    if (best >= 0 && slot(best)->confirmed == 0xFFFFFFFF) { uint32_t t = slot(best)->tries & 7; flash_clear(&slot(best)->tries, t & -t); }
    return best;
}
