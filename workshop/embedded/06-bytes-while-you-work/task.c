#include "board.h"

static volatile uint8_t last;
static volatile bool fresh = false;

void USART1_IRQHandler(void) {
    last = (uint8_t)USART1_DR;
    fresh = true;
}

bool uart_get(uint8_t *out) {
    if (!fresh) return false;
    *out = last;
    fresh = false;
    return true;
}

uint32_t uart_lost(void) {
    return 0;
}
