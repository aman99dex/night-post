// A sensor on two wires. It follows the edges of the clock, as a real one does.
#include <stdlib.h>
#include "board.h"
#include "sim.h"

enum { ADDRESS = 0x48 };
static uint8_t memory[256];

static bool my_scl = true, my_sda = true;    // what the player's chip does with the lines
static bool pulls;                           // the sensor pulls SDA down
static bool shorted;                         // a wire touches metal: SDA is down for ever
static enum { IDLE, HEAR, ANSWER, SPEAK, LISTEN, IGNORE } mode;
static enum { FOR_ADDRESS, FOR_REGISTER, FOR_DATA } expects;
static int bits, stops, beats;
static uint8_t shift, reg;
static bool reading, told_no;

static bool line(void) { return my_sda && !pulls && !shorted; }

static void next_bit(void) { pulls = !(shift >> (7 - bits) & 1); }

static void clock_up(void) {
    beats++;
    if (mode == HEAR) { shift = (uint8_t)(shift << 1 | line()); bits++; }
    if (mode == LISTEN) told_no = line();
}
static void clock_down(void) {
    switch (mode) {
    case HEAR:
        if (bits < 8) break;
        if ((expects == FOR_ADDRESS && shift >> 1 != ADDRESS) || (expects == FOR_REGISTER && shift >= 0xF0)) { mode = IGNORE; break; }
        reading = expects == FOR_ADDRESS && (shift & 1);
        if (expects == FOR_REGISTER) reg = shift;
        pulls = true; mode = ANSWER;
        break;
    case ANSWER:
        pulls = false; bits = 0;
        if (reading) { mode = SPEAK; shift = memory[reg++]; next_bit(); }
        else { mode = HEAR; expects = expects == FOR_ADDRESS ? FOR_REGISTER : FOR_DATA; shift = 0; }
        break;
    case SPEAK:
        if (++bits < 8) next_bit();
        else { pulls = false; mode = LISTEN; }
        break;
    case LISTEN:
        if (told_no) mode = IGNORE;
        else { mode = SPEAK; bits = 0; shift = memory[reg++]; next_bit(); }
        break;
    default: break;
    }
}

void scl(bool up) {
    if (up == my_scl) return;
    my_scl = up;
    if (up) clock_up(); else clock_down();
}
void sda(bool up) {
    bool before = line();
    my_sda = up;
    if (!my_scl || line() == before) return;
    if (before) { mode = HEAR; expects = FOR_ADDRESS; bits = 0; shift = 0; reading = false; }  // START
    else { mode = IDLE; stops++; }                                                             // STOP
}
bool sda_read(void) { return line(); }
void half_beat(void) {
    static long waits;
    if (++waits < 200000) return;
    puts("After 200,000 half beats the code is still busy with the wires. That is a whole second. Put a limit on every wait.");
    exit(1);
}

static const char *result(int r) { return r == I2C_OK ? "I2C_OK" : r == I2C_NO_ANSWER ? "I2C_NO_ANSWER" : r == I2C_STUCK ? "I2C_STUCK" : "something strange"; }

static void quiet_wires(void) { my_scl = my_sda = true; pulls = shorted = false; mode = IDLE; stops = beats = 0; }

// The state of the wires after a message.
static void free_wires(const char *when) {
    if (mistakes) return;
    if (pulls) wrong("%s: the sensor still holds SDA down, so there was no STOP. After the last byte your answer was 0, \"got it, go on\", and the sensor began the next byte.", when);
    else if (!my_scl) wrong("%s: your chip still holds SCL down. Nobody else can use the wires.", when);
    else if (!my_sda) wrong("%s: your chip still holds SDA down.", when);
    else if (!stops) wrong("%s: the message never got a STOP.", when);
}

static void good(uint8_t r, const char *when) {
    if (mistakes) return;
    uint8_t value = 0xEE;
    stops = 0;
    int got = i2c_read_register(ADDRESS, r, &value);
    if (got != I2C_OK) { wrong("%s: the result was %s.", when, result(got)); return; }
    if (value != memory[r]) { wrong("%s: register %d holds 0x%02X, but you read 0x%02X.", when, r, memory[r], value); return; }
    free_wires(when);
}
static void nobody(uint8_t address, uint8_t r, const char *when) {
    if (mistakes) return;
    uint8_t value = 0xEE;
    quiet_wires();
    int got = i2c_read_register(address, r, &value);
    if (got != I2C_NO_ANSWER) { wrong("%s: the result was %s and the value 0x%02X. Nobody sent that. It should be I2C_NO_ANSWER.", when, result(got), value); return; }
    if (value != 0xEE) { wrong("%s: there was no answer, but *value was changed to 0x%02X.", when, value); return; }
    if (mode != IDLE && !stops) { wrong("%s: the result is right, but there was no STOP. The wires are still taken.", when); return; }
    free_wires(when);
}

// The chip restarted in the middle of a read. The sensor is in the middle of `byte` and does not know it.
static void restart(uint8_t byte, int at) {
    if (mistakes) return;
    quiet_wires();
    mode = SPEAK; shift = byte; bits = at; reg = 1; next_bit();
    if (!pulls) return;  // a 1 is on the line, it looks free
    char when[120];
    snprintf(when, sizeof when, "After a restart, with the sensor in the middle of the byte %s", twos(byte, 8));
    uint8_t value = 0xEE;
    int got = i2c_read_register(ADDRESS, 3, &value);
    if (got != I2C_OK || value != memory[3])
        return wrong("%s, at bit %d: the result was %s and the value 0x%02X. Nine beats and a STOP should have freed the wires.", when, at + 1, result(got), value);
    free_wires(when);
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    for (int i = 0; i < 256; i++) memory[i] = (uint8_t)(i * 37 % 128);
    memory[0] = 0x5A; memory[1] = 0x00; memory[2] = 0xFF; memory[3] = 0x13;
    quiet_wires();
    good(0, "The first read"); good(0, "The second read"); good(1, "Reading the value 0"); good(2, "Reading the value 255"); good(3, "One more read");
    if (!mistakes && beats > 5 * 60) wrong("Five reads took %d beats of the clock. Four bytes with nine beats each should be enough for one.", beats);
    nobody(0x50, 0, "No sensor has the address 0x50");
    good(0, "A read after nobody answered");
    nobody(ADDRESS, 0xF7, "The sensor says no to register 0xF7");
    good(0, "A read after the sensor said no");
    for (int at = 0; at < 8; at++) { restart(0x00, at); restart(0x12, at); restart(0x40, at); }
    if (!mistakes) {
        quiet_wires(); shorted = true;
        uint8_t value = 0xEE;
        int got = i2c_read_register(ADDRESS, 0, &value);
        if (got != I2C_STUCK) wrong("A wire touches metal and SDA is down for ever. The result was %s. It should be I2C_STUCK.", result(got));
        shorted = false; mode = IDLE; my_scl = my_sda = true;
        good(0, "After the wire was repaired");
    }
    if (!mistakes) puts("The sensor answers, and nobody has to pull the plug any more.");
    return mistakes != 0;
}
