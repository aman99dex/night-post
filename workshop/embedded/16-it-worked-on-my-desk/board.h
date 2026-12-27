// What the night report needs.
#pragma once
#include <stdint.h>

#define HISTORY 8

typedef struct pipe {
    uint32_t metres;
    const struct pipe *next;  // NULL at the end of the chain
} pipe_t;

void send_char(char c);  // one letter to the harbour master

// These are in task.c. Each of them has one fault.
int32_t middle(int32_t a, int32_t b);
uint32_t first_lamps(int n);
void remember(int32_t reading);  // this one is right
int32_t newest(int back);
uint32_t pipe_length(const pipe_t *first);
void send_report(const char *const lines[], int count);
