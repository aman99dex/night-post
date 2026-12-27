#include "board.h"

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

// True when somebody answered.
static bool put_byte(uint8_t byte) {
    for (int i = 7; i >= 0; i--) put_bit(byte >> i & 1);
    return get_bit() == 0;
}

// The last byte of a message: the answer is a 1, so that the sensor lets go.
static uint8_t get_last_byte(void) {
    uint8_t byte = 0;
    for (int i = 0; i < 8; i++) byte = (uint8_t)(byte << 1 | get_bit());
    put_bit(1);
    return byte;
}

static bool free_wires(void) {
    if (sda_read()) return true;
    while (!sda_read()) for (int i = 0; i < 9; i++) get_bit();
    stop();
    return sda_read();
}

i2c_result_t i2c_read_register(uint8_t address, uint8_t reg, uint8_t *value) {
    if (!free_wires()) return I2C_STUCK;
    start();
    bool ok = put_byte((uint8_t)(address << 1)) && put_byte(reg);
    if (ok) {
        start();
        ok = put_byte((uint8_t)(address << 1 | 1));
    }
    if (ok) *value = get_last_byte();
    stop();
    return ok ? I2C_OK : I2C_NO_ANSWER;
}
