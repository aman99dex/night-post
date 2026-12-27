#include "board.h"
#define N 64
static volatile uint8_t ring[N];
static uint8_t head, tail;  // the compiler thinks that nobody else changes them
static volatile uint32_t lost;
void USART1_IRQHandler(void) {
    uint8_t b = (uint8_t)USART1_DR, next = (head + 1) % N;
    if (next == tail) { lost++; return; }
    ring[head] = b; head = next;
}
bool uart_get(uint8_t *out) {
    if (head == tail) return false;
    *out = ring[tail]; tail = (tail + 1) % N; return true;
}
uint32_t uart_lost(void) { return lost; }
