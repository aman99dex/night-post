#include "board.h"

moment_t read_clock(void) {
    moment_t m;
    m.s = clock_s;
    m.ms = clock_ms;
    return m;
}

bool take_job(void) {
    if (jobs == 0) return false;
    jobs = jobs - 1;
    return true;
}

void report(void) {
    radio_send(clock_s, clock_ms, jobs);
}
