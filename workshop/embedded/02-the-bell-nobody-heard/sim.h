// Small helpers for sim.c: say what is wrong, at most four times.
#pragma once
#include <stdarg.h>
#include <stdio.h>

static int mistakes;

__attribute__((format(printf, 1, 2), unused)) static void wrong(const char *text, ...) {
    if (mistakes++ >= 4) return;
    va_list args;
    va_start(args, text);
    vprintf(text, args);
    va_end(args);
    putchar('\n');
}

// Text for a number in twos, for example 0000 0101. Up to four of them in one printf.
__attribute__((unused)) static const char *twos(unsigned value, int bits) {
    static char room[4][48];
    static int turn;
    char *text = room[turn = (turn + 1) % 4], *p = text;
    for (int i = bits - 1; i >= 0; i--) {
        *p++ = value >> i & 1 ? '1' : '0';
        if (i && i % 4 == 0) *p++ = ' ';
    }
    *p = 0;
    return text;
}
