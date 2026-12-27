// The pretend chip: registers at real addresses, and interrupts between any two instructions.
// You do not need this file for the exercise. It is an interesting read afterwards.
#pragma once
#include <stdbool.h>
#include <stdint.h>

// The names are those of CMSIS, the header that comes with every ARM Cortex-M chip.
void __disable_irq(void);              // no interrupts from here on
void __enable_irq(void);               // interrupts may come again
uint32_t __get_PRIMASK(void);          // 1 when interrupts are off, 0 when they are on
void __set_PRIMASK(uint32_t primask);  // back to a state that __get_PRIMASK gave

// ---- for sim.c only ----

// Every access to an address from 0x40000000 to 0x4002FFFF stops the program and calls one of these.
// `looking` is false when the value is only needed because the program is about to write there.
extern uint32_t (*chip_read)(uint32_t address, bool looking);
extern void (*chip_write)(uint32_t address, uint32_t value);
void chip_start(void);

// Run `code`. With limit > 0 the chip goes one machine instruction at a time, and `isr` is called once,
// after instruction number `at` or as soon after it as interrupts are on. More than `limit` instructions: give up.
// Returns the number of instructions (0 without a limit), or -1 when the code was stopped.
long chip_run(void (*code)(void), void (*isr)(void), long at, long limit);
// Leave the code that chip_run is running. For chip_read, chip_write and interrupt routines.
void chip_stop(void);
// How many instructions the last run spent with interrupts off.
extern long chip_masked_steps;
