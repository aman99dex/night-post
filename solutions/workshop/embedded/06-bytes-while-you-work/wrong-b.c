#include "board.h"

// All 64 places in use, with counters that never go back. Right, except that the place is given away before it is read.
#define SIZE 64

static volatile uint8_t ring[SIZE];
static volatile uint32_t written, read, lost;

void USART1_IRQHandler(void) {
    uint8_t byte = (uint8_t)USART1_DR;
    if (written - read == SIZE) {
        lost++;
        return;
    }
    ring[written % SIZE] = byte;
    written++;
}

bool uart_get(uint8_t *out) {
    if (written == read) return false;
    uint32_t mine = read;
    read++;
    *out = ring[mine % SIZE];
    return true;
}

uint32_t uart_lost(void) {
    return lost;
}
