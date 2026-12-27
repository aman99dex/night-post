// The independent watchdog of the chip. Addresses, names and keys as on an STM32F4.
#pragma once
#include <stdbool.h>
#include <stdint.h>

#define IWDG_KR (*(volatile uint32_t *)0x40003000)   // takes a key, see below
#define IWDG_PR (*(volatile uint32_t *)0x40003004)   // how much slower than 32 kHz it counts: 0 is 4 times, 1 is 8 times, 2 is 16, 3 is 32
#define IWDG_RLR (*(volatile uint32_t *)0x40003008)  // the number it starts from after each feeding, up to 4095

enum { UNLOCK = 0x5555, START = 0xCCCC, FEED = 0xAAAA };
enum { PRESSURE, OIL, LOG, TASKS };  // TASKS is 3

// You write these in task.c.
void watch_start(void);         // once, at the beginning
void watch_alive(int task);     // each task calls it after each round
void watch_tick(void);          // the timer interrupt calls it every 100 ms
