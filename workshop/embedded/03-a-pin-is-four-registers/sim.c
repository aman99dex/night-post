// Port A of the chip, with a clock, 16 pins and an interrupt that uses pin 9.
#include "board.h"
#include "chip.h"
#include "sim.h"

enum { MODER = 0x40020000, PUPDR = 0x4002000C, IDR = 0x40020010, ODR = 0x40020014, BSRR = 0x40020018, CLOCK = 0x40023830 };
#define OLD_CLOCK 0x00100002u   // two other parts of the chip already have a clock

static uint32_t moder, pupdr, odr, enabled, outside, others[8];
static int watched, lost;
static int level_when_speaking;   // -1 until the watched pin speaks

static uint32_t field(uint32_t reg, int pin) { return reg >> (2 * pin) & 3; }

static uint32_t feel(void) {
    uint32_t v = 0;
    for (int p = 0; p < 16; p++) v |= (field(moder, p) == 1 ? odr >> p & 1 : outside >> p & 1) << p;
    return v;
}
static uint32_t on_read(uint32_t at, bool looking) {
    (void)looking;
    if (at == CLOCK) return enabled;
    if (!(enabled & 1)) return 0;
    switch (at) {
    case MODER: return moder;
    case PUPDR: return pupdr;
    case IDR: return feel();
    case ODR: return odr;
    case 0x40020004: case 0x40020008: return others[(at - MODER) / 4];
    }
    return 0;
}
static void on_write(uint32_t at, uint32_t v) {
    if (at == CLOCK) { enabled = v; return; }
    if (!(enabled & 1)) { lost++; return; }
    switch (at) {
    case MODER:
        moder = v;
        if (field(v, watched) == 1 && level_when_speaking < 0) level_when_speaking = odr >> watched & 1;
        break;
    case PUPDR: pupdr = v; break;
    case ODR: odr = v & 0xFFFF; break;
    case BSRR: odr = ((odr & ~(v >> 16)) | v) & 0xFFFF; break;
    case 0x40020004: case 0x40020008: others[(at - MODER) / 4] = v; break;
    }
}

static void power_on(void) {
    enabled = OLD_CLOCK; lost = 0; level_when_speaking = -1;
    moder = 0xA8000000u | 3u << 2 * watched | 1u << 2 * 9;   // 13, 14 and 15 belong to the debugger, 9 to an interrupt
    pupdr = 0x64000000u | 2u << 2 * watched;
    odr = 0; outside = 0;
}

static int pin; static bool on;
static void run_output(void) { gpio_output(pin, on); }
static void run_input(void) { gpio_input_pullup(pin); }
static void run_write(void) { gpio_write(pin, on); }
static void isr_on(void) { odr |= 1u << 9; }
static void isr_off(void) { odr &= ~(1u << 9); }

static void same(const char *call, const char *name, uint32_t was, uint32_t is, uint32_t mine) {
    uint32_t diff = (was ^ is) & ~mine;
    if (!diff || mistakes) return;
    int p = 0;
    while (!(diff >> 2 * p & 3)) p++;
    wrong("%s changed pin %d in %s from %u to %u. Only pin %d was meant.%s", call, p, name, field(was, p), field(is, p), watched,
          p >= 13 ? " The debugger is connected to pins 13 to 15, and now it is gone." : "");
}

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    char call[48];
    const int pins[] = {5, 0, 12};
    for (int i = 0; i < 6 && !mistakes; i++) {
        pin = watched = pins[i / 2]; on = i % 2 == 0;
        uint32_t mine = 3u << 2 * pin;

        power_on();
        uint32_t m = moder, u = pupdr;
        snprintf(call, sizeof call, "gpio_output(%d, %s)", pin, on ? "true" : "false");
        chip_run(run_output, NULL, 0, 0);
        if (lost) { wrong("%s wrote to port A %d time%s before the port had a clock. The chip ignored it.", call, lost, lost == 1 ? "" : "s"); break; }
        if (enabled != (OLD_CLOCK | 1)) wrong("%s should switch on bit 0 of RCC_AHB1ENR and leave the other clocks alone. The register was %08x and is now %08x.", call, OLD_CLOCK, enabled);
        same(call, "MODER", m, moder, mine);
        if (field(moder, pin) != 1) wrong("%s left the two bits of pin %d in MODER at %u. Speaking is 1. Before the call they were 3.", call, pin, field(moder, pin));
        else if (level_when_speaking != on) wrong("After %s the pin began to speak and said %d. The right level came later.", call, level_when_speaking);
        else if ((odr >> pin & 1) != on) wrong("After %s the pin says %u.", call, odr >> pin & 1);
        if (mistakes) break;

        for (int k = 0; k < 2; k++) {
            on = k == 0;
            snprintf(call, sizeof call, "gpio_write(%d, %s)", pin, on ? "true" : "false");
            chip_run(run_write, NULL, 0, 0);
            if (gpio_read(pin) != on) wrong("After %s, gpio_read(%d) says %d.", call, pin, gpio_read(pin));
        }
        // Now with an interrupt between every two instructions.
        for (int k = 0; k < 4 && !mistakes; k++) {
            on = k & 1;
            bool nine = k & 2;
            long n = 1;
            for (long at = 1; at <= n && !mistakes; at++) {
                odr = (on ? 0 : 1u << pin) | (nine ? 0 : 1u << 9);
                n = chip_run(run_write, nine ? isr_on : isr_off, at, 5000);
                if ((odr >> 9 & 1) != nine)
                    wrong("An interrupt switched pin 9 %s in the middle of gpio_write(%d, %s). Afterwards pin 9 was %s again. The driver read all 16 pins, changed one, and wrote an old picture of the others back.",
                          nine ? "on" : "off", pin, on ? "true" : "false", nine ? "off" : "on");
            }
        }

        power_on();
        m = moder; u = pupdr;
        snprintf(call, sizeof call, "gpio_input_pullup(%d)", pin);
        chip_run(run_input, NULL, 0, 0);
        if (lost) { wrong("%s wrote to port A before the port had a clock. The chip ignored it.", call); break; }
        same(call, "MODER", m, moder, mine);
        same(call, "PUPDR", u, pupdr, mine);
        if (field(moder, pin) != 0) wrong("%s left pin %d in MODER at %u. Listening is 0.", call, pin, field(moder, pin));
        if (field(pupdr, pin) != 1) wrong("%s left pin %d in PUPDR at %u. A pull up is 1. Before the call it was 2.", call, pin, field(pupdr, pin));
        for (int k = 0; k < 2; k++) {
            outside = k ? 1u << pin : 0xFFFFu & ~(1u << pin);
            if (gpio_read(pin) != k) wrong("Pin %d feels %d, but gpio_read(%d) says %d.", pin, k, pin, gpio_read(pin));
        }
    }
    if (!mistakes) puts("The lamp is on, the debugger is back, and pin 9 never noticed anything.");
    return mistakes != 0;
}
