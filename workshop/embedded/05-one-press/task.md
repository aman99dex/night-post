# One finger, nine presses

There is a brass button next to the boiler. One press adds one shovel of coal. Juno pressed it once, and nine shovels went in. The room is very warm now.

A button is two pieces of metal. When they meet they bounce for a few milliseconds, like a coin on a table, and the chip is fast enough to see every bounce. When the button is up, a pull-up resistor holds the pin high. When it is down, the pin is low.

Write a `button_t` in `task.c` that is not so nervous. The board calls `button_update(b, pin_high, now_ms)` again and again with the level of the pin and the time.

1. Return `PRESSED` once when the pin has been low for 20 milliseconds without a break.
2. Return `RELEASED` once when it has been high again for 20 milliseconds without a break.
3. Return `NOTHING` in every other call. A finger that stays on the button gives no second event.
4. A change of the level that lasts less than 20 milliseconds is noise. It gives no event.

A button is up when it starts. The board asks every millisecond when it has nothing else to do, and only every 7 milliseconds when it is busy, so look at the time and do not count calls. `now_ms` starts again at 0 when its 32 bits are full. There are two buttons, and you may change what is in the struct.

## Why it matters at work
Every button, reed switch and relay bounces, for 1 to 20 milliseconds. The same small machine is useful far from hardware: a health check that must fail for a while before the pager rings, or a search field that waits until you stop typing. It is called debouncing there too.
