#include "board.h"

static volatile int reports;

// 32,000 beats in a second, divided by 32, are 1,000. Counting down 1,000 of them takes one second.
void watch_start(void) {
    IWDG_KR = UNLOCK;
    IWDG_PR = 3;
    IWDG_RLR = 999;
    IWDG_KR = START;
}

void watch_alive(int task) {
    (void)task;
    reports++;
}

void watch_tick(void) {
    if (reports < TASKS) return;  // three reports, but from whom?
    reports = 0;
    IWDG_KR = FEED;
}
