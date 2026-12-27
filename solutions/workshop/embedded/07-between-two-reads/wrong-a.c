#include "board.h"

moment_t read_clock(void) {
    __disable_irq();
    moment_t m = {clock_s, clock_ms};
    __enable_irq();
    return m;
}

bool take_job(void) {
    __disable_irq();
    bool any = jobs > 0;
    if (any) jobs = jobs - 1;
    __enable_irq();
    return any;
}

void report(void) {
    __disable_irq();
    uint32_t s = clock_s, ms = clock_ms, waiting = jobs;
    __enable_irq();
    radio_send(s, ms, waiting);
}
