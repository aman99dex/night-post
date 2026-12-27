// The interrupt comes after every single instruction, one after the other, until it hurts.
#include "board.h"
#include "sim.h"

volatile uint32_t clock_s, clock_ms, jobs;

static uint32_t no_read(uint32_t at, bool looking) { (void)at; (void)looking; return 0; }
static void no_write(uint32_t at, uint32_t v) { (void)at; (void)v; }

static moment_t m; static bool took;
static uint32_t rs, rms, rjobs; static int radios; static bool radio_deaf;

void radio_send(uint32_t s, uint32_t ms, uint32_t jobs_waiting) {
    rs = s; rms = ms; rjobs = jobs_waiting; radios++;
    radio_deaf = __get_PRIMASK();
}

static void tick(void) { if (++clock_ms == 1000) { clock_ms = 0; clock_s++; } }
static void tick_and_add(void) { tick(); jobs++; }
static void add(void) { jobs++; }
static bool stolen;
static void steal(void) { if (jobs) { jobs--; stolen = true; } }

static void run_clock(void) { m = read_clock(); }
static void run_take(void) { took = take_job(); }
static void run_report(void) { report(); }
static void off_clock(void) { __disable_irq(); m = read_clock(); }
static void off_take(void) { __disable_irq(); took = take_job(); }
static void off_report(void) { __disable_irq(); report(); }

static void set(uint32_t s, uint32_t ms, uint32_t j) { clock_s = s; clock_ms = ms; jobs = j; radios = 0; stolen = false; }

// The state after a call: interrupts must be as they were.
static void state(const char *who, bool were_off) {
    bool off = __get_PRIMASK();
    if (off && !were_off) wrong("%s came back and interrupts are still off. The clock stands still from now on. Look at every way out of the function.", who);
    if (!off && were_off) wrong("Somebody switched interrupts off and then called %s. When it came back they were on. It must leave the state that it found.", who);
    if (!mistakes && chip_masked_steps > 150 && !were_off) wrong("%s kept interrupts off for %ld instructions. Copy inside, work outside.", who, chip_masked_steps);
}

int main(void) {
    chip_read = no_read; chip_write = no_write;
    chip_start();

    long n = 1;
    for (long at = 1; at <= n; at++) {
        set(12, 999, 0);
        n = chip_run(run_clock, tick, at, 20000);
        bool before = m.s == 12 && m.ms == 999, after = m.s == 13 && m.ms == 0;
        if (!before && !after) { wrong("It was 12 s 999 ms, and one millisecond later 13 s 0 ms. read_clock says %u s %u ms. The interrupt came after instruction %ld, between the two reads.", m.s, m.ms, at); break; }
        state("read_clock", false);
        if (mistakes) return 1;
    }
    int first = mistakes;
    void (*const other[])(void) = {add, steal};
    for (int o = 0; o < 2 && mistakes == first; o++) for (uint32_t have = 0; have < 3 && mistakes == first; have++) {
        n = 1;
        for (long at = 1; at <= n && mistakes == first; at++) {
            set(0, 0, have);
            n = chip_run(run_take, other[o], at, 20000);
            state("take_job", false);
            if (mistakes > first) break;
            uint32_t want = have + (o == 0) - stolen - took;
            if (jobs != want || stolen + took > (int)have + (o == 0)) {
                char there[32];
                snprintf(there, sizeof there, have == 1 ? "There was %u job" : "There were %u jobs", have);
                if (o == 0) wrong("%s. While take_job ran, an interrupt added one. Now jobs is %u, but %u should be left. The new job was overwritten.", there, jobs, want);
                else wrong("%s. While take_job ran, an interrupt took one. Now jobs is %u, and two workers have the same job.", there, jobs);
            } else if (!took && have > 0 && !stolen) wrong("There were %u jobs, but take_job said there are none.", have);
        }
    }
    int second = mistakes;
    n = 1;
    for (long at = 1; at <= n && mistakes == second; at++) {
        set(12, 999, 3);
        n = chip_run(run_report, tick_and_add, at, 20000);
        if (radios != 1) { wrong("report called the radio %d times. It should be once.", radios); break; }
        bool before = rs == 12 && rms == 999 && rjobs == 3, after = rs == 13 && rms == 0 && rjobs == 4;
        if (!before && !after) wrong("One interrupt changed the time from 12 s 999 ms to 13 s 0 ms and the jobs from 3 to 4. The radio sent %u s %u ms and %u jobs, a moment that never was.", rs, rms, rjobs);
        else if (radio_deaf) wrong("The radio was sending while interrupts were off. It is slow. Copy the three numbers inside the critical section and send outside.");
        else state("report", false);
    }
    if (!mistakes) {
        set(1, 2, 1); chip_run(off_clock, NULL, 0, 0); state("read_clock", true);
        set(1, 2, 1); chip_run(off_take, NULL, 0, 0); state("take_job", true);
        set(1, 2, 0); chip_run(off_take, NULL, 0, 0); if (!mistakes) state("take_job", true);
        set(1, 2, 1); chip_run(off_report, NULL, 0, 0); if (!mistakes) state("report", true);
    }
    if (!mistakes) puts("The interrupt tried every instruction. There was no crack to come in.");
    return mistakes != 0;
}
