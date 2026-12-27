#include "board.h"

// A shared counter. count-- in uart_get and count++ in the interrupt can meet.
#define SIZE 64

static volatile uint8_t ring[SIZE];
static volatile uint32_t head, tail, count, lost;

void USART1_IRQHandler(void) {
    uint8_t byte = (uint8_t)USART1_DR;
    if (count == SIZE) {
        lost++;
        return;
    }
    ring[head] = byte;
    head = (head + 1) % SIZE;
    count++;
}

bool uart_get(uint8_t *out) {
    if (count == 0) return false;
    *out = ring[tail];
    tail = (tail + 1) % SIZE;
    count--;
    return true;
}

uint32_t uart_lost(void) {
    return lost;
}
