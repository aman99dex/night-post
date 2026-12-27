#include "board.h"

bool time_is_up(uint32_t start, uint32_t wait) {
    return TIM2_CNT >= start + wait;
}

bool reached(uint32_t deadline) {
    return TIM2_CNT >= deadline;
}

bool short_time_is_up(uint16_t start, uint16_t wait) {
    uint16_t now = TIM3_CNT;
    return now - start >= wait;
}
