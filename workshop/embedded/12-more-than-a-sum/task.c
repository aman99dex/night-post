#include "board.h"

uint16_t crc16_update(uint16_t crc, uint8_t byte) {
    return (uint16_t)(crc + byte);
}

uint16_t crc16(const uint8_t *data, size_t length) {
    uint16_t crc = 0;
    for (size_t i = 0; i < length; i++) crc = crc16_update(crc, data[i]);
    return crc;
}
