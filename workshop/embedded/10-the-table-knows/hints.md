The old code asks for the event first and forgets the state. How many pairs of a state and an event are there? The task lists 8 of them. What does your code do with the other 12?
---
A cell of the table needs two things: a function to call and the next state. Look out for this: cells that you do not fill in are filled with zeros, and zero is `COLD`. An empty cell must be recognisable, and it must mean "stay".
---
```c
typedef struct {
    void (*act)(void);  // NULL: this pair is not in the table
    state_t next;
} cell_t;

static const cell_t table[STATES][EVENTS] = {
    [COLD][START] = {light_up, HEATING},
    /* seven more */
};
```

Before you read a cell, check that `event` is one of the events. `table[now][250]` is memory that belongs to somebody else. For `RESET` write a function that does nothing.
