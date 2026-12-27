#include "board.h"

// A packed struct has no gaps. The order of the bytes is still ours, not theirs.
typedef struct __attribute__((packed)) {
    uint8_t mark;
    uint16_t pump;
    int16_t tenths;
    uint32_t serial;
    uint8_t letters;
} head_t;

size_t report_write(const report_t *r, uint8_t *out, size_t room) {
    size_t letters = strlen(r->name);
    if (room < sizeof(head_t) + letters) return 0;
    head_t h = {0xA7, r->pump, (int16_t)r->tenths, r->serial, (uint8_t)letters};
    memcpy(out, &h, sizeof h);
    memcpy(out + sizeof h, r->name, letters);
    return sizeof h + letters;
}

bool report_read(const uint8_t *in, size_t length, report_t *r) {
    head_t h;
    if (length < sizeof h) return false;
    memcpy(&h, in, sizeof h);
    if (h.mark != 0xA7 || h.letters > NAME_MAX_LETTERS || length != sizeof h + h.letters) return false;
    r->pump = h.pump;
    r->tenths = h.tenths;
    r->serial = h.serial;
    memcpy(r->name, in + sizeof h, h.letters);
    r->name[h.letters] = 0;
    return true;
}
