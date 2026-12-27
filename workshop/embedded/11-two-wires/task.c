#include "board.h"

// ---- these four are right ----

static void start(void) {
    sda(true); half_beat();
    scl(true); half_beat();
    sda(false); half_beat();  // falls while SCL is up
    scl(false);
}

static void stop(void) {
    scl(false); half_beat();
    sda(false); half_beat();
    scl(true); half_beat();
    sda(true); half_beat();  // rises while SCL is up
}

static void put_bit(bool bit) {
    sda(bit); half_beat();
    scl(true); half_beat();
    scl(false);
}

static bool get_bit(void) {
    sda(true); half_beat();  // let go, somebody else speaks
    scl(true); half_beat();
    bool bit = sda_read();
    scl(false);
    return bit;
}

// ---- from here on it is yours ----

static void put_byte(uint8_t byte) {
    for (int i = 7; i >= 0; i--) put_bit(byte >> i & 1);
    get_bit();  // the ninth beat
}

static uint8_t get_byte(void) {
    uint8_t byte = 0;
    for (int i = 0; i < 8; i++) byte = (uint8_t)(byte << 1 | get_bit());
    put_bit(0);  // the ninth beat
    return byte;
}

i2c_result_t i2c_read_register(uint8_t address, uint8_t reg, uint8_t *value) {
    start();
    put_byte((uint8_t)(address << 1));  // the lowest bit 0: I will write
    put_byte(reg);
    start();
    put_byte((uint8_t)(address << 1 | 1));  // the lowest bit 1: I will read
    *value = get_byte();
    stop();
    return I2C_OK;
}
