#include <stdint.h>

// Wider at the division, but the sum has lost its top already.
uint8_t average(const uint8_t *readings, int count) {
    uint8_t sum = 0;
    for (int i = 0; i < count; i++) sum += readings[i];
    if (count == 0) return 0;
    return (uint32_t)sum / (uint32_t)count;
}
