#include <stdint.h>

// The average of all readings, rounded down. No readings: 0.
uint8_t average(const uint8_t *readings, int count) {
    uint32_t sum = 0;
    for (int i = 0; i < count; i++) sum += readings[i];
    if (count == 0) return 0;
    return sum / count;
}
