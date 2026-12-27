// A finger, some brass, and a busy board.
#include "task.c"
#include "sim.h"

typedef struct { uint32_t at; bool low; } edge_t;
typedef struct { const char *name; const edge_t *edges; int count; uint32_t down, up; } story_t;   // down and up: when the level became quiet, 0 for never

#define STORY(name, e, down, up) {name, e, sizeof e / sizeof *e, down, up}
static const edge_t clean[] = {{100, 1}, {400, 0}};
static const edge_t bouncy[] = {{100, 1}, {101, 0}, {102, 1}, {104, 0}, {105, 1}, {107, 0}, {108, 1}, {109, 0}, {111, 1}, {112, 0}, {113, 1}, {114, 0}, {115, 1}, {116, 0}, {117, 1},
                                {400, 0}, {402, 1}, {403, 0}};
static const edge_t noise[] = {{100, 1}, {103, 0}, {150, 1}, {165, 0}, {300, 1}, {319, 0}};
static const edge_t dip[] = {{100, 1}, {300, 0}, {312, 1}, {500, 0}};
static const edge_t slow[] = {{100, 1}, {112, 0}, {118, 1}, {130, 0}, {136, 1}, {400, 0}};
static const story_t stories[] = {
    STORY("One clean press", clean, 100, 400),
    STORY("One press that bounces", bouncy, 117, 403),
    STORY("Three short disturbances and no press", noise, 0, 0),
    STORY("One long press with a gap of 12 milliseconds in it", dip, 100, 500),
    STORY("A dirty contact that needs 36 milliseconds to become quiet", slow, 136, 400),
};

static bool low_at(const story_t *s, uint32_t t) {
    bool low = false;
    for (int i = 0; i < s->count && s->edges[i].at <= t; i++) low = s->edges[i].low;
    return low;
}

static void play(const story_t *s, uint32_t step, uint32_t base) {
    button_t b, other;
    button_init(&b); button_init(&other);
    int presses = 0, releases = 0;
    uint32_t pressed = 0, released = 0;
    for (uint32_t t = 0; t < 700; t += step) {
        event_t e = button_update(&b, !low_at(s, t), base + t);
        if (e == PRESSED && !presses++) pressed = t;
        if (e == RELEASED && !releases++) released = t;
        if (button_update(&other, true, base + t) != NOTHING) { wrong("Nobody touched the second button, and still it gave an event. Do both share a variable?"); return; }
    }
    char when[80] = "";
    if (step > 1) snprintf(when, sizeof when, " (the board asks every %u milliseconds)", step);
    if (base) snprintf(when, sizeof when, " (the counter of milliseconds starts again on the way)");
    int want = s->down ? 1 : 0;
    if (presses != want) wrong("%s%s: PRESSED came %d times instead of %d.", s->name, when, presses, want);
    else if (releases != want) wrong("%s%s: RELEASED came %d times instead of %d.", s->name, when, releases, want);
    else if (want) {
        // The board can see a new level up to one step late, and then needs one more look after the 20 milliseconds.
        if (pressed < s->down + 20) wrong("%s%s: PRESSED came at %u ms. The pin was quiet only since %u ms.", s->name, when, pressed, s->down);
        else if (pressed > s->down + 20 + 2 * step) wrong("%s%s: the pin was low and quiet since %u ms, but PRESSED came at %u ms. That is too late.", s->name, when, s->down, pressed);
        else if (released < s->up + 20) wrong("%s%s: RELEASED came at %u ms. The pin was quiet only since %u ms.", s->name, when, released, s->up);
        else if (released > s->up + 20 + 2 * step) wrong("%s%s: the pin was high and quiet since %u ms, but RELEASED came at %u ms. That is too late.", s->name, when, s->up, released);
    }
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    for (int i = 0; i < 5; i++) play(&stories[i], 1, 0);
    if (!mistakes) { play(&stories[0], 7, 0); play(&stories[1], 7, 0); }
    if (!mistakes) { play(&stories[1], 1, 0u - 125); play(&stories[0], 1, 0u - 410); }
    if (!mistakes) puts("One finger, one press, one shovel.");
    return mistakes != 0;
}
