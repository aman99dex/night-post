#include <string.h>
#include "board.h"

int32_t middle(int32_t a, int32_t b) {
    return (a + b) / 2;
}

uint32_t first_lamps(int n) {
    return (1u << n) - 1;
}

static int32_t history[HISTORY];
static int at = 0;  // where the next reading goes

void remember(int32_t reading) {
    history[at] = reading;
    at = (at + 1) % HISTORY;
}

int32_t newest(int back) {
    return history[(at - 1 - back) % HISTORY];
}

uint32_t pipe_length(const pipe_t *first) {
    if (first == NULL) return 0;
    return first->metres + pipe_length(first->next);
}

void send_report(const char *const lines[], int count) {
    char text[4096];
    text[0] = 0;
    for (int i = 0; i < count; i++) {
        strcat(text, lines[i]);
        strcat(text, "\n");
    }
    for (const char *c = text; *c; c++) send_char(*c);
}
