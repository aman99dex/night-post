#include "board.h"

// 32,000 beats in a second, divided by 32, are 1,000. Counting down 1,000 of them takes one second.
void watch_start(void) {
    IWDG_KR = UNLOCK;  // without this key the chip ignores the next two lines
    IWDG_PR = 3;
    IWDG_RLR = 999;
    IWDG_KR = START;   // from here on nothing can stop the dog, not even we
}

void watch_alive(int task) {
    (void)task;
}

void watch_tick(void) {
    IWDG_KR = FEED;
}
