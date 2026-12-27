#include "board.h"

bool time_is_up(uint32_t start, uint32_t wait) {
    uint32_t now = TIM2_CNT;
    if (now < start) return true;  // it started again, so it must have been long
    return now >= start + wait;
}

bool reached(uint32_t deadline) {
    return (int32_t)(TIM2_CNT - deadline) >= 0;
}

bool short_time_is_up(uint16_t start, uint16_t wait) {
    return (uint16_t)(TIM3_CNT - start) >= wait;
}
