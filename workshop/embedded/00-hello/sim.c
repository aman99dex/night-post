// The panel of the boiler.
#include <stdint.h>
#include "sim.h"

uint8_t average(const uint8_t *readings, int count);

static void expect(const char *what, const uint8_t *readings, int count, int want) {
    int got = average(readings, count);
    if (got != want) wrong("average of %s gave %d, but it should be %d", what, got, want);
}

int main(void) {
    static uint8_t full[1000];
    for (int i = 0; i < 1000; i++) full[i] = 255;
    expect("20, 30, 10", (uint8_t[]){20, 30, 10}, 3, 20);
    expect("200, 210, 205", (uint8_t[]){200, 210, 205}, 3, 205);
    expect("0, 1", (uint8_t[]){0, 1}, 2, 0);
    expect("a thousand readings of 255", full, 1000, 255);
    expect("no readings", full, 0, 0);
    if (!mistakes) puts("The panel says 205. Juno takes her boots off again.");
    return mistakes != 0;
}
