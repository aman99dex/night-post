#include "board.h"

uint16_t crc16_update(uint16_t crc, uint8_t byte) {
    crc ^= byte;
    for (int i = 0; i < 8; i++) {
        bool low = crc & 1;  // from the other end
        crc >>= 1;
        if (low) crc ^= 0x8408;
    }
    return crc;
}

uint16_t crc16(const uint8_t *data, size_t length) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < length; i++) crc = crc16_update(crc, data[i]);
    return crc;
}
