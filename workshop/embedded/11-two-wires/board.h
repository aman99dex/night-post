// The two wires of an I2C bus. true lets go of a line, false pulls it down.
#pragma once
#include <stdbool.h>
#include <stdint.h>

void scl(bool up);
void sda(bool up);
bool sda_read(void);  // the real level of the line, whoever pulls it
void half_beat(void);  // waits 5 microseconds. The bus runs at 100 kHz

typedef enum { I2C_OK, I2C_NO_ANSWER, I2C_STUCK } i2c_result_t;

// You repair this in task.c.
i2c_result_t i2c_read_register(uint8_t address, uint8_t reg, uint8_t *value);
