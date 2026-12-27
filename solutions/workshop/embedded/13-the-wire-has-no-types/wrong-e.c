#include "board.h"
size_t report_write(const report_t *r, uint8_t *out, size_t room) {
    size_t n = strlen(r->name);
    if (room < 10 + n) return 0;
    uint16_t t = (uint16_t)r->tenths;
    uint8_t h[10] = {0xA7, r->pump >> 8, r->pump & 255, t >> 8, t & 255, r->serial >> 24, r->serial >> 16 & 255, r->serial >> 8 & 255, r->serial & 255, (uint8_t)n};
    memcpy(out, h, 10); memcpy(out + 10, r->name, n);
    return 10 + n;
}
bool report_read(const uint8_t *in, size_t length, report_t *r) {
    if (in[0] != 0xA7 || in[9] > 12 || length != 10u + in[9]) return false;
    r->pump = (uint16_t)(in[1] << 8 | in[2]);
    r->tenths = (int16_t)(in[3] << 8 | in[4]);
    r->serial = (uint32_t)in[5] << 24 | (uint32_t)in[6] << 16 | (uint32_t)in[7] << 8 | in[8];
    memcpy(r->name, in + 10, in[9]); r->name[in[9]] = 0;
    return true;
}
