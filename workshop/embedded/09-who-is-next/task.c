#include "board.h"

uint32_t sched_step(task_t *tasks, int count) {
    for (int i = 0; i < count; i++) {
        if (millis() % tasks[i].period == 0) tasks[i].run();
    }
    return 1;
}
