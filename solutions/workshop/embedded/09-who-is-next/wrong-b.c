#include "board.h"

uint32_t sched_step(task_t *tasks, int count) {
    uint32_t now = millis(), sleep = UINT32_MAX;
    for (int i = 0; i < count; i++) {
        task_t *t = &tasks[i];
        int32_t late = (int32_t)(now - t->next);
        if (late >= 0) {
            t->next += t->period;  // the rhythm stays, and so do the missed times
            t->run();
            return 0;
        }
        if ((uint32_t)-late < sleep) sleep = (uint32_t)-late;
    }
    return sleep;
}
