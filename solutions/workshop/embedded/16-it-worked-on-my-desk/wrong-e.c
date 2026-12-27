#include <string.h>
#include "board.h"
int32_t middle(int32_t a, int32_t b) { return (int32_t)(((int64_t)a + b) / 2); }
uint32_t first_lamps(int n) { return (uint32_t)((1ull << n) - 1); }
static int32_t history[HISTORY];
static int at = 0;
void remember(int32_t reading) { history[at] = reading; at = (at + 1) % HISTORY; }
int32_t newest(int back) { return history[(unsigned)(at - 1 - back) % HISTORY]; }
uint32_t pipe_length(const pipe_t *first) { uint32_t m = 0; while (first) { m += first->metres; first = first->next; } return m; }
void send_report(const char *const lines[], int count) {
    static char text[4096]; text[0] = 0;
    for (int i = 0; i < count; i++) { strcat(text, lines[i]); strcat(text, "\n"); }
    for (const char *c = text; *c; c++) send_char(*c);
}
