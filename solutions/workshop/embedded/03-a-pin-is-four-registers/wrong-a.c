#include "board.h"

static void set_field(volatile uint32_t *reg, int pin, uint32_t value) {
    *reg = (*reg & ~(3u << (2 * pin))) | value << (2 * pin);
}

static void clock_on(void) {
    RCC_AHB1ENR |= 1u;
    (void)RCC_AHB1ENR;  // the clock needs a moment to arrive, a read takes long enough
}

void gpio_output(int pin, bool first) {
    clock_on();
    gpio_write(pin, first);  // the level first, then speak
    set_field(&GPIOA->MODER, pin, 1);
}

void gpio_input_pullup(int pin) {
    clock_on();
    set_field(&GPIOA->PUPDR, pin, 1);
    set_field(&GPIOA->MODER, pin, 0);
}

void gpio_write(int pin, bool on) {
    if (on) GPIOA->ODR |= 1u << pin;
    else GPIOA->ODR &= ~(1u << pin);
}

bool gpio_read(int pin) {
    return GPIOA->IDR >> pin & 1u;
}
