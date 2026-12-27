// Two counters of the chip. They count alone, and start again at 0 when they are full.
#pragma once
#include <stdbool.h>
#include <stdint.h>

#define TIM2_CNT (*(volatile uint32_t *)0x40000024)  // 32 bits, one step each millisecond
#define TIM3_CNT (*(volatile uint16_t *)0x40000424)  // 16 bits, one step each microsecond

// You write these in task.c.
bool time_is_up(uint32_t start, uint32_t wait);
bool reached(uint32_t deadline);
bool short_time_is_up(uint16_t start, uint16_t wait);
