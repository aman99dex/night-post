#include "board.h"

typedef struct {
    void (*act)(void);  // NULL: this pair is not in the table
    state_t next;
} cell_t;

static void light_up(void) { burner(true); }
static void open_up(void) { valve(true); }
static void fire_out(void) { burner(false); }
static void shut_down(void) { valve(false); burner(false); }
static void leak_hot(void) { fire_out(); horn(); }
static void leak_running(void) { shut_down(); horn(); }
static void nothing(void) {}

static const cell_t table[STATES][EVENTS] = {
    [COLD][START] = {light_up, HEATING},
    [COLD][LEAK] = {horn, FAULT},
    [HEATING][HOT] = {open_up, RUNNING},
    [HEATING][STOP] = {fire_out, COLD},
    [HEATING][LEAK] = {leak_hot, FAULT},
    [RUNNING][STOP] = {shut_down, COLD},
    [RUNNING][LEAK] = {leak_running, FAULT},
    [FAULT][RESET] = {nothing, COLD},
};

state_t engine_next(state_t now, int event) {
    if (event < 0 || event >= EVENTS) return now;
    const cell_t *cell = &table[now][event];
    if (cell->act) cell->act();  // an empty cell does nothing. But where does it go?
    return cell->next;
}
