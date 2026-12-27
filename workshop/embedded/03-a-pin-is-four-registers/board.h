// Port A of the chip. Addresses and names as on an STM32F4.
#pragma once
#include <stdbool.h>
#include <stdint.h>

typedef struct {
    volatile uint32_t MODER;    // 2 bits for each pin: 0 listen, 1 speak, 2 special use, 3 measure
    volatile uint32_t OTYPER;   // not needed today
    volatile uint32_t OSPEEDR;  // not needed today
    volatile uint32_t PUPDR;    // 2 bits for each pin: 0 nothing, 1 pull up, 2 pull down
    volatile uint32_t IDR;      // what the pins feel
    volatile uint32_t ODR;      // what the pins say
    volatile uint32_t BSRR;     // bits 0 to 15 switch on, bits 16 to 31 switch off, 0 does nothing
} gpio_t;

#define GPIOA ((gpio_t *)0x40020000)
#define RCC_AHB1ENR (*(volatile uint32_t *)0x40023830)  // bit 0 is the clock of port A

// You write these in task.c.
void gpio_output(int pin, bool first);
void gpio_input_pullup(int pin);
void gpio_write(int pin, bool on);
bool gpio_read(int pin);
