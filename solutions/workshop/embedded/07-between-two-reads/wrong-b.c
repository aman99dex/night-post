#include "board.h"

moment_t read_clock(void) {
    uint32_t before = __get_PRIMASK();
    __disable_irq();
    moment_t m = {clock_s, clock_ms};
    __set_PRIMASK(before);
    return m;
}

bool take_job(void) {
    uint32_t before = __get_PRIMASK();
    __disable_irq();
    if (jobs == 0) return false;  // the way out that everybody forgets
    jobs = jobs - 1;
    __set_PRIMASK(before);
    return true;
}

void report(void) {
    uint32_t before = __get_PRIMASK();
    __disable_irq();
    uint32_t s = clock_s, ms = clock_ms, waiting = jobs;
    __set_PRIMASK(before);
    radio_send(s, ms, waiting);
}
