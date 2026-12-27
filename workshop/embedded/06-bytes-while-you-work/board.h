// The serial line from the harbour master. Addresses and names as on an STM32F4.
#pragma once
#include <stdbool.h>
#include <stdint.h>

#define USART1_SR (*(volatile uint32_t *)0x40011000)  // status, bit 5 is 1 while a byte waits in DR
#define USART1_DR (*(volatile uint32_t *)0x40011004)  // the byte. Reading it makes room for the next one

// You write these in task.c.
void USART1_IRQHandler(void);  // the chip calls it for every byte that arrives
bool uart_get(uint8_t *out);
uint32_t uart_lost(void);
