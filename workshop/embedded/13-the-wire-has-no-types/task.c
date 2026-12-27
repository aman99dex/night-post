#include "board.h"

size_t report_write(const report_t *r, uint8_t *out, size_t room) {
    if (room < sizeof *r) return 0;
    memcpy(out, r, sizeof *r);
    return sizeof *r;
}

bool report_read(const uint8_t *in, size_t length, report_t *r) {
    if (length < sizeof *r) return false;
    memcpy(r, in, sizeof *r);
    return true;
}
