// A cable that runs past the big motors.
#include <string.h>
#include "board.h"
#include "sim.h"

static uint16_t of(const char *text) { return crc16((const uint8_t *)text, strlen(text)); }

static void different(const char *sent, const char *arrived) {
    if (of(sent) == of(arrived)) wrong("\"%s\" was sent and \"%s\" arrived. Both have the check number 0x%04X, so nobody notices.", sent, arrived, of(sent));
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    different("OPEN VALVE 12", "OPEN VALVE 21");
    different("PUMP 3 SPEED 5", "PUMP 5 SPEED 3");
    uint16_t got = of("123456789");
    if (got != 0x29B1) {
        wrong("The CRC of 123456789 is 0x%04X. It should be 0x29B1.", got);
        if (got == 0x31C3) puts("  0x31C3 is what comes out when the CRC begins with 0 (that kind is called XMODEM).");
        if (got == 0x6F91 || got == 0x2189 || got == 0x906E) puts("  That is what comes out when the bits go the other way: the lowest bit first, and shifting to the right.");
    }
    if (mistakes) return 1;
    if (crc16(NULL, 0) != 0xFFFF) wrong("The CRC of an empty message should be the start value 0xFFFF. It is 0x%04X.", crc16(NULL, 0));

    // In pieces, and with the CRC at the end of the message.
    uint8_t message[66];
    uint32_t x = 2463534242u;
    for (int i = 0; i < 64; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; message[i] = (uint8_t)x; }
    uint16_t whole = crc16(message, 64), step = 0xFFFF;
    for (int i = 0; i < 64; i++) step = crc16_update(step, message[i]);
    if (whole != step) wrong("64 bytes at once give 0x%04X, and one after another with crc16_update they give 0x%04X.", whole, step);
    message[64] = (uint8_t)(whole >> 8); message[65] = (uint8_t)whole;
    if (crc16(message, 66) != 0) wrong("A message with its own CRC at the end should have the CRC 0. That is how a receiver checks it. It is 0x%04X.", crc16(message, 66));

    // Every damaged stretch of up to 16 bits must be seen.
    for (int at = 0; at < 64 * 8 - 16 && !mistakes; at++) for (int kind = 0; kind < 40 && !mistakes; kind++) {
        x ^= x << 13; x ^= x >> 17; x ^= x << 5;
        uint32_t damage = kind == 0 ? 0x8000 : (x & 0x7FFF) | 0x8000;
        uint8_t arrived[64];
        memcpy(arrived, message, 64);
        for (int b = 0; b < 16; b++) if (damage >> (15 - b) & 1) arrived[(at + b) / 8] ^= (uint8_t)(0x80 >> (at + b) % 8);
        if (crc16(arrived, 64) == whole) wrong("Bits %d to %d were damaged, and the CRC did not notice.", at, at + 15);
    }
    if (!mistakes) puts("19,840 damaged messages, and every one was caught. Valve 21 stays shut.");
    return mistakes != 0;
}
