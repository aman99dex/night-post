#include <stdint.h>

// 16 bits are enough for three gauges, but not for a thousand readings.
uint8_t average(const uint8_t *readings, int count) {
    uint16_t sum = 0;
    for (int i = 0; i < count; i++) sum += readings[i];
    if (count == 0) return 0;
    return sum / count;
}
