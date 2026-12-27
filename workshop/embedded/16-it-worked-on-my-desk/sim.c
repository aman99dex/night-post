// Uses the functions the way the pumps do, not the way their author did.
#include <string.h>
#include "board.h"
#include "sim.h"

extern int ub_found;

static char sent[2000];
static size_t letters;
void send_char(char c) { if (letters < sizeof sent - 1) sent[letters++] = c; }

static void half(int32_t a, int32_t b, int32_t want) {
    int32_t got = middle(a, b);
    if (got != want) wrong("middle(%d, %d) gave %d. It should be %d.", a, b, got, want);
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    half(4, 8, 6); half(3, 4, 3); half(-3, -4, -3); half(1, 1, 1); half(-7, 7, 0);
    half(2000000000, 2000000000, 2000000000); half(INT32_MIN, INT32_MIN, INT32_MIN); half(INT32_MAX, INT32_MIN, 0);
    for (int a = -5; a <= 5 && !mistakes; a++) for (int b = -5; b <= 5 && !mistakes; b++) half(a, b, (a + b) / 2);
    for (int a = 0; a < 4 && !mistakes; a++) for (int b = 0; b < 4 && !mistakes; b++) {
        half(INT32_MIN + a, INT32_MIN + b, (int32_t)(((int64_t)INT32_MIN * 2 + a + b) / 2));
        half(INT32_MAX - a, INT32_MAX - b, (int32_t)(((int64_t)INT32_MAX * 2 - a - b) / 2));
    }

    for (int n = 0; n <= 32; n++) {
        uint32_t want = (uint32_t)(((uint64_t)1 << n) - 1), got = first_lamps(n);
        if (got != want) wrong("first_lamps(%d) gave 0x%08X. It should be 0x%08X.", n, got, want);
    }

    int before = mistakes;
    for (int i = 1; i <= 20; i++) {
        remember(i * 100);
        for (int back = 0; back < 8 && back < i && mistakes == before; back++)
            if (newest(back) != (i - back) * 100) wrong("After %d readings newest(%d) should be %d. It gave %d.", i, back, (i - back) * 100, newest(back));
    }

    static pipe_t pipes[5000];
    uint32_t total = 0;
    for (int i = 0; i < 5000; i++) { pipes[i].metres = (uint32_t)i % 9 + 1; pipes[i].next = i + 1 < 5000 ? &pipes[i + 1] : NULL; total += pipes[i].metres; }
    if (pipe_length(pipes) != total) wrong("A chain of 5,000 pipes has %u metres. pipe_length says %u.", total, pipe_length(pipes));
    if (pipe_length(NULL) != 0) wrong("No pipe has 0 metres. pipe_length says %u.", pipe_length(NULL));

    const char *const lines[] = {"pressure 4", "", "oil 7"};
    send_report(lines, 3);
    if (strcmp(sent, "pressure 4\n\noil 7\n")) wrong("send_report sent this:\n%s\nIt should be the lines \"pressure 4\", \"\" and \"oil 7\", each with a line end.", sent);
    if (!mistakes) {   // a long line, on a bad night
        static char text[601];
        memset(text, 'z', 600);
        letters = 0; memset(sent, 0, sizeof sent);
        send_report((const char *[]){text}, 1);
        if (letters != 601 || memcmp(sent, text, 600) || sent[600] != '\n') wrong("A line of 600 letters and its line end are 601 characters. send_report sent %zu%s.", letters, letters == 601 ? ", but not the right ones" : "");
    }
    return mistakes || ub_found;
}
