// Tries every state with every event, and with numbers that are no event.
#include <string.h>
#include "board.h"
#include "sim.h"

extern int ub_found;

static char done[200];
static void note(const char *what) { if (strlen(done) < 150) { if (*done) strcat(done, ", "); strcat(done, what); } }
void burner(bool on) { note(on ? "burner(true)" : "burner(false)"); }
void valve(bool open) { note(open ? "valve(true)" : "valve(false)"); }
void horn(void) { note("horn()"); }

static const char *const states[] = {"COLD", "HEATING", "RUNNING", "FAULT"};
static const char *const events[] = {"START", "HOT", "STOP", "LEAK", "RESET"};
static const char *name(int state) { return state >= 0 && state < STATES ? states[state] : "a state that does not exist"; }

typedef struct { int state, event; const char *act; int next; } rule_t;
static const rule_t rules[] = {
    {COLD, START, "burner(true)", HEATING}, {COLD, LEAK, "horn()", FAULT},
    {HEATING, HOT, "valve(true)", RUNNING}, {HEATING, STOP, "burner(false)", COLD}, {HEATING, LEAK, "burner(false), horn()", FAULT},
    {RUNNING, STOP, "valve(false), burner(false)", COLD}, {RUNNING, LEAK, "valve(false), burner(false), horn()", FAULT},
    {FAULT, RESET, "", COLD},
};

static void pair(int state, int event, const char *called) {
    const char *act = ""; int next = state; bool listed = false;
    for (size_t i = 0; i < sizeof rules / sizeof *rules; i++) if (rules[i].state == state && rules[i].event == event) { act = rules[i].act; next = rules[i].next; listed = true; }
    *done = 0;
    int got = engine_next((state_t)state, event);
    if (got == next && !strcmp(done, act)) return;
    wrong("%s and then %s:%s\n  you did:     %s, new state %s\n  it should be: %s, new state %s", states[state], called, listed ? "" : " this pair is not in the table.",
          *done ? done : "nothing", name(got), *act ? act : "nothing", states[next]);
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    pair(FAULT, START, "START");   // the reason for all this comes first
    if (strstr(done, "burner(true)")) puts("  The boiler leaks, and the fire is on.");
    for (int s = 0; s < STATES; s++) for (int e = 0; e < EVENTS; e++) if (s != FAULT || e != START) pair(s, e, events[e]);
    if (mistakes > 4) printf("... and %d more pairs.\n", mistakes - 4);
    if (mistakes) return 1;
    const int strange[] = {5, 6, 250, -1, 2000};
    for (int s = 0; s < STATES; s++) for (int i = 0; i < 5; i++) {
        char called[40];
        snprintf(called, sizeof called, "the number %d", strange[i]);
        pair(s, strange[i], called);
        if (ub_found) { printf("The event was %d, and there is no such event.\n", strange[i]); return 1; }
    }
    if (!mistakes) puts("Twenty pairs, twenty right answers. START under a leaking boiler does nothing at all.");
    return mistakes != 0;
}
