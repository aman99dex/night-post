#include "board.h"
int32_t middle(int32_t a, int32_t b) { return a / 2 + b / 2 + (a % 2 + b % 2) / 2; }
uint32_t first_lamps(int n) { return n == 32 ? 0xFFFFFFFF : (1u << n) - 1; }
static int32_t history[HISTORY];
static int at = 0;
void remember(int32_t reading) { history[at] = reading; at = (at + 1) % HISTORY; }
int32_t newest(int back) { return history[(at + HISTORY - 1 - back) % HISTORY]; }
uint32_t pipe_length(const pipe_t *first) { uint32_t m = 0; while (first) { m += first->metres; first = first->next; } return m; }
void send_report(const char *const lines[], int count) { for (int i = 0; i < count; i++) { for (const char *c = lines[i]; *c; c++) send_char(*c); send_char('\n'); } }
