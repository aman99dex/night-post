// The flash memory of a pump, with two places for programs.
#pragma once
#include <stdbool.h>
#include <stdint.h>

#define SLOT_MAGIC 0x504D5550u  // the letters PUMP
#define SLOT_SPACE 4096u

typedef struct {
    uint32_t magic, version, size, crc;
    uint32_t confirmed;  // 0: this program has proved itself
    uint32_t tries;      // bits 0, 1 and 2: a 1 is a try that is left
    uint8_t program[SLOT_SPACE];
} slot_t;

const slot_t *slot(int n);                            // slot 0 or slot 1
uint32_t crc32(const uint8_t *data, uint32_t length);
void flash_clear(const uint32_t *word, uint32_t bits);  // turns these bits of the word into 0

// You write this in task.c.
int boot_choose(void);
