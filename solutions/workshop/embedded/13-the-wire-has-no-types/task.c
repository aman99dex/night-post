#include "board.h"

enum { MARK = 0xA7, HEAD = 10 };  // ten bytes before the name

size_t report_write(const report_t *r, uint8_t *out, size_t room) {
    size_t letters = strlen(r->name);
    if (room < HEAD + letters) return 0;
    uint32_t t = (uint32_t)r->tenths;
    out[0] = MARK;
    out[1] = (uint8_t)(r->pump >> 8);
    out[2] = (uint8_t)r->pump;
    out[3] = (uint8_t)(t >> 8);
    out[4] = (uint8_t)t;
    for (int i = 0; i < 4; i++) out[5 + i] = (uint8_t)(r->serial >> (24 - 8 * i));
    out[9] = (uint8_t)letters;
    memcpy(out + HEAD, r->name, letters);
    return HEAD + letters;
}

bool report_read(const uint8_t *in, size_t length, report_t *r) {
    if (length < HEAD || in[0] != MARK) return false;
    size_t letters = in[9];
    if (letters > NAME_MAX_LETTERS || length != HEAD + letters) return false;
    r->pump = (uint16_t)(in[1] << 8 | in[2]);
    r->tenths = (int16_t)(in[3] << 8 | in[4]);
    r->serial = (uint32_t)in[5] << 24 | (uint32_t)in[6] << 16 | (uint32_t)in[7] << 8 | in[8];
    memcpy(r->name, in + HEAD, letters);
    r->name[letters] = 0;
    return true;
}
