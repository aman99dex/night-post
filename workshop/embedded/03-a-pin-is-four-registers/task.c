#include "board.h"

void gpio_output(int pin, bool first) {
    GPIOA->MODER = 1u << (2 * pin);
    gpio_write(pin, first);
}

void gpio_input_pullup(int pin) {
    GPIOA->MODER = 0u << (2 * pin);
    GPIOA->PUPDR = 1u << (2 * pin);
}

void gpio_write(int pin, bool on) {
    if (on) GPIOA->ODR |= 1u << pin;
    else GPIOA->ODR &= ~(1u << pin);
}

bool gpio_read(int pin) {
    return GPIOA->IDR >> pin & 1u;
}
