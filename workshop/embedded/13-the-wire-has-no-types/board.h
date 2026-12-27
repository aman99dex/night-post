// A report of a pump, as our own program keeps it.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

#define NAME_MAX_LETTERS 12

typedef struct {
    uint16_t pump;
    int32_t tenths;                    // temperature, -215 is 21.5 degrees below zero. Fits into 16 bits
    uint32_t serial;
    char name[NAME_MAX_LETTERS + 1];  // ends with a 0
} report_t;

// You write these in task.c.
size_t report_write(const report_t *r, uint8_t *out, size_t room);
bool report_read(const uint8_t *in, size_t length, report_t *r);
