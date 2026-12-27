// Two counters, shown at the moments that matter.
#include "board.h"
#include "chip.h"
#include "sim.h"

static uint32_t now;
static int reads;

static uint32_t on_read(uint32_t at, bool looking) {
    if (looking) reads++;
    return at == 0x40000024 ? now : at == 0x40000424 ? now & 0xFFFF : 0;
}
static void on_write(uint32_t at, uint32_t v) { (void)at; (void)v; wrong("Something was written to a counter. Only read them."); }

static const char *yes(bool b) { return b ? "true" : "false"; }
static void once(const char *who) {
    if (reads != 1) wrong("%s read the counter %d times. It moves between two reads, so read it once.", who, reads);
}

static void up(uint32_t start, uint32_t wait, uint32_t gone) {
    now = start + gone; reads = 0;
    bool got = time_is_up(start, wait), want = gone >= wait;
    if (got != want) wrong("time_is_up(%u, %u) says %s when TIM2_CNT is %u. %u milliseconds have gone by%s.", start, wait, yes(got), now, gone, now < start ? ", and the counter started again on the way" : "");
    else once("time_is_up");
}
static void due(uint32_t deadline, int32_t late) {
    now = deadline + (uint32_t)late; reads = 0;
    bool got = reached(deadline), want = late >= 0;
    if (got == want) once("reached");
    else if (late < 0) wrong("reached(%u) says true when TIM2_CNT is %u. There are still %d milliseconds to go.", deadline, now, -late);
    else wrong("reached(%u) says false when TIM2_CNT is %u. The deadline was %d milliseconds ago.", deadline, now, late);
}
static void quick(uint16_t start, uint16_t wait, uint16_t gone) {
    now = (uint16_t)(start + gone); reads = 0;
    bool got = short_time_is_up(start, wait), want = gone >= wait;
    if (got != want) wrong("short_time_is_up(%u, %u) says %s when TIM3_CNT is %u. %u microseconds have gone by.", start, wait, yes(got), now, gone);
    else once("short_time_is_up");
}

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    const uint32_t starts[] = {1000, 0, 0xFFFFFFF0, 0xFFFFFFFF, 0x7FFFFFFF, 0x80000000};
    const uint32_t gone[] = {0, 5, 19, 20, 21, 500, 3000000000u};
    for (int s = 0; s < 6 && mistakes < 1; s++) for (int g = 0; g < 7; g++) up(starts[s], 20, gone[g]);
    for (int s = 0; s < 6 && mistakes < 1; s++) { up(starts[s], 3600000, 3599999); up(starts[s], 3600000, 3600000); up(starts[s], 3000000000u, 2999999999u); up(starts[s], 0, 0); }
    int before = mistakes;
    const int32_t late[] = {0, -1, 1, -20, 20, -2000000000, 2000000000};
    for (int s = 0; s < 6 && mistakes < before + 1; s++) for (int l = 0; l < 7; l++) due(starts[s], late[l]);
    before = mistakes;
    const uint16_t shorts[] = {1000, 0, 65530, 65535, 32767, 32768};
    const uint16_t passed[] = {0, 5, 19, 20, 21, 500, 40000, 65000};
    for (int s = 0; s < 6 && mistakes < before + 1; s++) for (int g = 0; g < 8; g++) quick(shorts[s], 20, passed[g]);
    if (!mistakes) puts("Day fifty came and went. The pump did not notice.");
    return mistakes != 0;
}
