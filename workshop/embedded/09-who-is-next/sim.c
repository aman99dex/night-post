// A clock that moves only when somebody works or sleeps.
#include <stdbool.h>
#include "board.h"
#include "sim.h"

static uint32_t now, base;                 // base: the time at the start
static uint32_t cost[3], runs[3], begun[3][8000];
static int ran_now;
static uint32_t nap_at, nap;               // at this time the log takes this long, once

uint32_t millis(void) { return now; }

static void work(int i) {
    if (runs[i] < 8000) begun[i][runs[i]] = now - base;
    runs[i]++; ran_now++;
    now += cost[i];
    if (i == 2 && nap && now - base >= nap_at) { now += nap; nap = 0; }
}
static void pressure(void) { work(0); }
static void oil(void) { work(1); }
static void logbook(void) { work(2); }
static const char *const names[] = {"the pressure", "the oil", "the log"};
static const uint32_t periods[] = {10, 25, 100};

static int wakes;
// Runs the table until `length` milliseconds have gone by. False when something is so wrong that the rest makes no sense.
static bool play(uint32_t start, uint32_t length, bool strict) {
    task_t tasks[] = {{pressure, 10, start + 10}, {oil, 25, start + 25}, {logbook, 100, start + 100}};
    base = start; now = start + 1; wakes = 0;
    for (int i = 0; i < 3; i++) { runs[i] = 0; cost[i] = (uint32_t[]){1, 6, 3}[i]; }
    while (now - base < length) {
        ran_now = 0;
        uint32_t sleep = sched_step(tasks, 3), t = now - base;
        if (!strict) { now += sleep; if (ran_now || sleep) continue; }
        if (ran_now > 1) { wrong("At %u ms one call of sched_step ran %d tasks. It should run one and return 0. In the meantime a more important one may have become due.", t, ran_now); return false; }
        if (ran_now && sleep) { wrong("At %u ms a task ran and sched_step returned %u. After a task it should return 0, so that the board asks again at once.", t, sleep); return false; }
        if (!ran_now) {
            uint32_t least = UINT32_MAX;
            for (int i = 0; i < 3; i++) { uint32_t to_go = periods[i] - t % periods[i]; if (to_go < least) least = to_go; }
            if (!sleep) { wrong("At %u ms sched_step ran nothing and returned 0. The chip never sleeps.", t); return false; }
            if (sleep > least) { wrong("At %u ms sched_step said that the chip can sleep for %u ms, but a task is due in %u ms.", t, sleep, least); return false; }
            now += sleep; wakes++;
        }
    }
    return true;
}

// Every time of the rhythm must have one run, soon after it.
static void rhythm(const char *when, uint32_t length) {
    for (int i = 0; i < 3; i++) for (uint32_t k = 0; k < length / periods[i] - 1; k++) {
        uint32_t want = (k + 1) * periods[i];
        if (k >= runs[i] || begun[i][k] >= want + periods[i]) { wrong("%s: %s was due at %u ms and did not run in time. Was another task busy at that moment?", when, names[i], want); return; }
        if (begun[i][k] < want) { wrong("%s: run number %u of %s came at %u ms. It was due at %u ms.", when, k + 1, names[i], begun[i][k], want); return; }
        if (begun[i][k] > want + 8) { wrong("%s: run number %u of %s was due at %u ms and came at %u ms. The rhythm slips a little each time.", when, k + 1, names[i], want, begun[i][k]); return; }
    }
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    // First the thing that matters: is anything forgotten? Then the exact rules.
    if (!play(0, 2000, false)) return 1;
    rhythm("The first two seconds", 2000);
    if (mistakes || !play(0, 60000, true)) return 1;
    rhythm("One quiet minute", 60000);
    if (!mistakes && wakes > 8000) wrong("In one minute the chip woke up %d times for nothing. It should sleep until the next task is due.", wakes);

    if (!mistakes) {
        nap = 352; nap_at = 1000;
        if (!play(0, 3000, true)) return 1;
        uint32_t late = 0, after = 0;
        for (uint32_t k = 0; k < runs[0]; k++) { if (begun[0][k] > 1300 && begun[0][k] < 1390) late++; if (begun[0][k] >= 1390 && begun[0][k] % 10 > 8) after++; }
        if (late > 5) wrong("The log was busy for 352 ms, once. In the 30 ms after that the pressure ran %u times. The missed times should be dropped.", late);
        else if (late < 3) wrong("The log was busy for 352 ms, once. In the 30 ms after that the pressure ran %u times. It should run once at once, and then go on in its rhythm.", late);
        else if (after) wrong("The log was busy for 352 ms, once. After that the pressure lost its rhythm: it was due at 10, 20, 30 and so on, and still is.");
    }
    if (!mistakes) {
        if (!play(0u - 4000, 8000, true)) { puts("This happened close to the moment when millis() starts again at 0."); return 1; }
        rhythm("On day fifty, when millis() starts again at 0", 8000);
    }
    if (!mistakes) puts("A quiet minute: thousands of looks at the pressure, none missed, and Juno slept through it.");
    return mistakes != 0;
}
