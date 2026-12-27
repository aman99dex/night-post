// The lamp panel of the engine room.
#pragma once
#include <stdbool.h>
#include <stdint.h>

// On an STM32F4 chip this is the output register of port A.
#define PANEL (*(volatile uint32_t *)0x40020014)

// You write these in task.c.
void lamp_on(int n);
void lamp_off(int n);
void lamp_toggle(int n);
bool lamp_is_on(int n);
void pump_speed(uint32_t level);
