// Numbers with 16 bits before the point and 16 bits after it, for a chip that knows only whole numbers.
#pragma once
#include <stdint.h>

typedef int32_t q16_t;      // counts steps of 1/65536
#define Q16_ONE 65536       // the number 1
#define Q16_MAX INT32_MAX   // just below 32768
#define Q16_MIN INT32_MIN   // exactly -32768

// You write these in task.c.
q16_t q16_mul(q16_t a, q16_t b);
q16_t q16_div(q16_t a, q16_t b);
