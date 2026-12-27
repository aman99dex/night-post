// A bell that rings in the middle of the main program, a boiler and a whistle.
#include "chip.h"
#include "sim.h"

void bell_isr(void);
void wait_for_bell(void);
void wait_for_steam(void);
void whistle(void);

static int looks, steam_after, heard[8], count;

static uint32_t on_read(uint32_t at, bool looking) {
    if (at == 0x40001000 && looking) return ++looks > steam_after ? 1 : 0;
    return 0;
}
static void on_write(uint32_t at, uint32_t value) {
    if (at == 0x40001004 && count < 8) heard[count++] = (int)value;
}

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    for (int at = 1; at <= 40 && !mistakes; at++)
        if (chip_run(wait_for_bell, bell_isr, at, 5000) < 0)
            wrong("The bell rang after instruction %d of wait_for_bell. Nearly 5,000 instructions later it was still waiting. The machine code reads the flag once and then goes round without looking again.", at);
    if (!mistakes && chip_run(wait_for_bell, NULL, 0, 5000) >= 0)
        wrong("wait_for_bell came back, but the bell had not rung since the last time.");

    steam_after = 5;
    if (chip_run(wait_for_steam, NULL, 0, 5000) < 0) {
        if (looks <= steam_after) wrong("wait_for_steam read the register STEAM %d time%s and then went round for 5,000 instructions. The boiler had steam at read number 6.", looks, looks == 1 ? "" : "s");
        else wrong("There was steam, but wait_for_steam did not come back.");
    } else if (looks <= steam_after) wrong("wait_for_steam came back after %d reads, and there was no steam yet.", looks);

    if (chip_run(whistle, NULL, 0, 5000) < 0) wrong("whistle never came back.");
    if (count != 2 || heard[0] != 1 || heard[1] != 0) {
        wrong("The valve should get a 1 and then a 0. What arrived:%s", count ? "" : " nothing");
        for (int i = 0; i < count; i++) printf("  %d\n", heard[i]);
    }
    if (!mistakes) puts("The bell, the steam and the whistle. Everybody hears everybody.");
    return mistakes != 0;
}
