#include "board.h"

bool time_is_up(uint32_t start, uint32_t wait) {
    return TIM2_CNT >= (uint64_t)start + wait;  // no overflow, but the counter still starts again
}

bool reached(uint32_t deadline) {
    return (int32_t)(TIM2_CNT - deadline) >= 0;
}

bool short_time_is_up(uint16_t start, uint16_t wait) {
    return (uint16_t)(TIM3_CNT - start) >= wait;
}
