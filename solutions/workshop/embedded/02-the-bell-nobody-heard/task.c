#include <stdbool.h>
#include <stdint.h>

static volatile bool rung = false;

static volatile uint32_t *const STEAM = (volatile uint32_t *)0x40001000;  // bit 0 is 1 when there is enough steam
static volatile uint32_t *const VALVE = (volatile uint32_t *)0x40001004;  // 1 opens the whistle, 0 closes it

// The chip calls this when the bell rings, between any two instructions of the main program.
void bell_isr(void) {
    rung = true;
}

// Wait until the bell has rung since the last call.
void wait_for_bell(void) {
    while (!rung) {
    }
    rung = false;
}

void wait_for_steam(void) {
    while ((*STEAM & 1u) == 0) {
    }
}

void whistle(void) {
    *VALVE = 1;
    *VALVE = 0;
}
