# A pin is four registers

The chip in the engine room has 16 pins on port A. A pin can listen or speak, and somebody has to tell it which. Juno wrote a driver at four in the morning. The lamp stays dark, and the debugger has lost its connection to the chip. She would like to know why, but not before breakfast.

`board.h` describes port A as a `struct`. Its fields lie one after the other in memory, exactly where the registers are, so `GPIOA->ODR` is a register. The names are those of a real STM32F4 chip.

| Register | Bits for each pin | Meaning |
|---|---|---|
| `RCC_AHB1ENR` | bit 0 for the whole port | 1 gives port A its clock. Without a clock every write to the port is lost |
| `MODER` | 2 bits, pin 5 has bits 10 and 11 | 0 listens, 1 speaks, 2 special use, 3 measures a voltage |
| `PUPDR` | 2 bits | 0 nothing, 1 a weak pull up, 2 a weak pull down |
| `IDR` | 1 bit | what the pin feels, read only |
| `ODR` | 1 bit | what the pin says |
| `BSRR` | write only | a 1 in bit n switches pin n on, a 1 in bit n + 16 switches it off, a 0 does nothing |

Write the driver in `task.c`.

1. `gpio_output(pin, first)` makes the pin speak. From the first moment on it says `first`. A heater that is on for one microsecond too early has already clicked its relay.
2. `gpio_input_pullup(pin)` makes the pin listen, with a weak pull up.
3. `gpio_write(pin, on)` sets the level. An interrupt can come between any two instructions and change **another** pin. Its change must survive.
4. `gpio_read(pin)` tells what the pin feels.

Leave the other pins and the other clocks as they are. Pins 13, 14 and 15 are in use from the start: the debugger is connected there.

## Why it matters at work
This is the first page of every microcontroller project, and the three faults here are the three classics: a forgotten clock (everything reads 0 and you doubt yourself for an afternoon), a field that was not cleared, and a read, change, write that an interrupt can tear apart. Chip makers added registers like `BSRR` for exactly the last one: one write, nothing to tear.
