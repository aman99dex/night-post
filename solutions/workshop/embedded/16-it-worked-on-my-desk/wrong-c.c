#include <string.h>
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
    size_t size = 1;
    for (int i = 0; i < count; i++) size += strlen(lines[i]) + 1;
    char text[size];  // only as much as we need
    text[0] = 0;
    for (int i = 0; i < count; i++) strcat(strcat(text, lines[i]), "\n");
    for (const char *c = text; *c; c++) send_char(*c);
}
