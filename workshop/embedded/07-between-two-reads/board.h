// The clock and the job list of the engine room. An interrupt changes them at any moment.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "chip.h"  // __disable_irq, __enable_irq, __get_PRIMASK, __set_PRIMASK

extern volatile uint32_t clock_s, clock_ms;  // 12 and 999, then 13 and 0
extern volatile uint32_t jobs;               // how many jobs wait. Interrupts add and take

typedef struct { uint32_t s, ms; } moment_t;

void radio_send(uint32_t s, uint32_t ms, uint32_t jobs_waiting);  // slow

// You write these in task.c.
moment_t read_clock(void);
bool take_job(void);
void report(void);
