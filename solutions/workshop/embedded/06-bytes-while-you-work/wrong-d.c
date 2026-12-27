#include "board.h"

#define SIZE 64

static volatile uint8_t ring[SIZE];
static volatile uint32_t head;  // where the next byte goes, only the interrupt changes it
static volatile uint32_t tail;  // the oldest byte, only uart_get changes it
static volatile uint32_t lost;

void USART1_IRQHandler(void) {
    uint8_t byte = (uint8_t)USART1_DR;
    uint32_t next = (head + 1) % SIZE;
    if (next == tail) {  // make room by dropping the oldest
        lost++;
        tail = (tail + 1) % SIZE;
    }
    ring[head] = byte;
    head = next;
}

bool uart_get(uint8_t *out) {
    if (head == tail) return false;
    *out = ring[tail];
    tail = (tail + 1) % SIZE;
    return true;
}

uint32_t uart_lost(void) {
    return lost;
}
