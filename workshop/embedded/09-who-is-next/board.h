// The work of the engine room and the clock of the chip.
#pragma once
#include <stdint.h>

typedef struct {
    void (*run)(void);  // a pointer to a function. Call it with tasks[i].run()
    uint32_t period;    // milliseconds
    uint32_t next;      // the time when it is due
} task_t;

uint32_t millis(void);  // milliseconds since the start. Begins again at 0 when its 32 bits are full

// You write this in task.c.
uint32_t sched_step(task_t *tasks, int count);
