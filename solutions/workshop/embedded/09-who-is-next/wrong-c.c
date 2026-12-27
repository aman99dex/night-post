#include "board.h"

uint32_t sched_step(task_t *tasks, int count) {
    uint32_t now = millis(), sleep = UINT32_MAX;
    for (int i = 0; i < count; i++) {
        task_t *t = &tasks[i];
        if (now >= t->next) {
            uint32_t late = now - t->next;
            t->next += (late / t->period + 1) * t->period;  // the first time of the rhythm after now
            t->run();
            return 0;
        }
        if (t->next - now < sleep) sleep = t->next - now;
    }
    return sleep;
}
