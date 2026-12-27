// The check number at the end of every message.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

// You write these in task.c.
uint16_t crc16_update(uint16_t crc, uint8_t byte);
uint16_t crc16(const uint8_t *data, size_t length);
