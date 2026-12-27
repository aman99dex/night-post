#include <stddef.h>
#include "board.h"

int32_t middle(int32_t a, int32_t b) {
    return (int32_t)(((int64_t)a + b) / 2);
}

uint32_t first_lamps(int n) {
    return (uint32_t)(((uint64_t)1 << n) - 1);
}

static int32_t history[HISTORY];
static int at = 0;  // where the next reading goes

void remember(int32_t reading) {
    history[at] = reading;
    at = (at + 1) % HISTORY;
}

int32_t newest(int back) {
    return history[(at - 1 - back + HISTORY) % HISTORY];
}

uint32_t pipe_length(const pipe_t *first) {
    uint32_t metres = 0;
    for (const pipe_t *p = first; p; p = p->next) metres += p->metres;
    return metres;
}

void send_report(const char *const lines[], int count) {
    for (int i = 0; i < count; i++) {
        for (const char *c = lines[i]; *c; c++) send_char(*c);
        send_char('\n');
    }
}
