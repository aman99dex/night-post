#include "board.h"

uint16_t crc16_update(uint16_t crc, uint8_t byte) {
    crc = (uint16_t)(crc ^ byte << 8);
    for (int i = 0; i < 8; i++) {
        bool top = crc & 0x8000;
        crc = (uint16_t)(crc << 1);
        if (top) crc ^= 0x1021;
    }
    return crc;
}

uint16_t crc16(const uint8_t *data, size_t length) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < length; i++) crc = crc16_update(crc, data[i]);
    return crc;
}
