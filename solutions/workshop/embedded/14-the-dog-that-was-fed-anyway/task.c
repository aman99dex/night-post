#include "board.h"

static volatile bool alive[TASKS];

// 32,000 beats in a second, divided by 32, are 1,000. Counting down 1,000 of them takes one second.
void watch_start(void) {
    IWDG_KR = UNLOCK;
    IWDG_PR = 3;
    IWDG_RLR = 999;
    IWDG_KR = START;
}

void watch_alive(int task) {
    alive[task] = true;
}

void watch_tick(void) {
    for (int i = 0; i < TASKS; i++) if (!alive[i]) return;
    for (int i = 0; i < TASKS; i++) alive[i] = false;
    IWDG_KR = FEED;
}
