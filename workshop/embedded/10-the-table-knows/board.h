// The boiler: its states, its events, and the things that can be switched.
#pragma once
#include <stdbool.h>
#include <stddef.h>

typedef enum { COLD, HEATING, RUNNING, FAULT, STATES } state_t;  // STATES is 4, the number of states
enum { START, HOT, STOP, LEAK, RESET, EVENTS };                  // EVENTS is 5

void burner(bool on);
void valve(bool open);
void horn(void);

// You write this in task.c.
state_t engine_next(state_t now, int event);
