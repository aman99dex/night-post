// Three tasks, a timer and a dog.
#include "board.h"
#include "chip.h"
#include "sim.h"

static uint32_t pr, rlr, now, fed;
static bool open_door, started;

static uint32_t on_read(uint32_t at, bool looking) { (void)looking; return at == 0x40003004 ? pr : at == 0x40003008 ? rlr : 0; }
static void on_write(uint32_t at, uint32_t v) {
    if (at == 0x40003000) {
        open_door = v == UNLOCK;
        if (v == START) started = true;
        if (v == START || v == FEED) fed = now;
    }
    if (at == 0x40003004 && open_door) pr = v & 7;
    if (at == 0x40003008 && open_door) rlr = v & 0xFFF;
}

static const char *const names[] = {"PRESSURE", "OIL", "LOG"};
static const uint32_t rounds[] = {10, 250, 400};

// Runs for `length` ms. Task i reports until dies[i]. Returns the time of the bite, or 0.
static uint32_t live(uint32_t length, const uint32_t dies[3], uint32_t shift) {
    for (now++; ; now++) {
        uint32_t t = now;
        for (int i = 0; i < 3; i++) if ((t + shift) % rounds[i] == 0 && t < dies[i]) watch_alive(i);
        if (t % 100 == 0) watch_tick();
        if (started && t - fed >= (rlr + 1) * (4u << pr) / 32) return t;
        if (t >= length) return 0;
    }
}

// A fresh dog, and flags as after a healthy start.
static void healthy_start(void) {
    pr = 0; rlr = 0xFFF; started = open_door = false; now = fed = 0;
    watch_start();
}

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    const uint32_t never = UINT32_MAX;
    healthy_start();
    uint32_t span = started ? (rlr + 1) * (4u << pr) / 32 : 0;
    if (span < 980 || span > 1020) { wrong("After watch_start the dog should wait for 1000 ms. It waits for %u ms. That function was right before.", span); return 1; }

    // One after another falls silent at 5 seconds. Then two at once.
    const uint32_t deaths[][3] = {{never, never, 5000}, {never, 5000, never}, {5000, never, never}, {never, 5000, 5000}, {5000, 5000, never}, {5000, never, 5000}, {5000, 5000, 5000}};
    const char *const who[] = {"LOG hung", "OIL hung", "PRESSURE hung", "OIL and LOG hung", "PRESSURE and OIL hung", "PRESSURE and LOG hung", "All three tasks hung"};
    for (int d = 0; d < 7 && !mistakes; d++) {
        healthy_start();
        uint32_t bite = live(20000, deaths[d], 0);
        if (!bite) wrong("%s after 5 seconds. 15 seconds later the dog was still being fed. %s", who[d], d < 6 ? "The others and the timer were running, and that was enough for it." : "Only the timer was running.");
        else if (bite < 5000) wrong("All three tasks worked, and still the dog bit after %u ms. The slowest one, %s, reports every %u ms.", bite, names[LOG], rounds[LOG]);
        else if (bite > 5000 + 2000) wrong("%s after 5 seconds, and the dog bit only %u ms later. 2,000 ms should be enough.", who[d], bite - 5000);
    }
    for (int i = 0; i < 3 && !mistakes; i++) {
        // The flags of the time before may still be up, so give it one round more.
        uint32_t dies[3] = {never, never, never};
        dies[i] = 0;
        healthy_start();
        uint32_t bite = live(20000, dies, 0);
        if (!bite || bite > 2500) wrong("%s never started. The dog should notice that too.", names[i]);
    }
    for (uint32_t shift = 0; shift < 400 && !mistakes; shift += 37) {
        healthy_start();
        uint32_t bite = live(60000, (uint32_t[]){never, never, never}, shift);
        if (bite) wrong("All three tasks worked, and still the dog bit after %u ms.", bite);
    }
    if (!mistakes) puts("The dog sleeps while everybody works. It is awake two seconds after somebody stops.");
    return mistakes != 0;
}
