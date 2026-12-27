# Bytes while you work

A cable from the harbour master ends in the engine room. It carries one byte after another, 11,520 in a second. The hardware that listens is a **UART**. It has room for a single byte. When the next one arrives and the first is still there, one of them is gone.

So the chip rings for every byte: it calls `USART1_IRQHandler`, between any two instructions of the main program. The main program is busy with the boiler and comes to `uart_get` when it has time. Last night a message of 40 letters came in while the main program was busy. It found one letter: the last.

The two need a place between them, a **ring buffer**: an array of 64 bytes, one index where the interrupt writes, one where the main program reads. Both walk forward and start again at the front after the end.

Write it in `task.c`.

1. `USART1_IRQHandler` takes the byte out of `USART1_DR` and puts it into the ring. Reading `USART1_DR` also tells the hardware that the byte was collected.
2. `uart_get(out)` gives the oldest byte and returns `true`, or returns `false` when there is nothing. Bytes come out in the order in which they came in.
3. When the ring is full, the new byte is thrown away and counted. The old ones stay. `uart_lost()` tells how many were thrown away. The ring must be able to hold 63 or 64 bytes.
4. An interrupt, or three of them one after another, may come at any instruction of `uart_get`. Nothing may get lost, doubled or mixed up. Do it without switching interrupts off.
5. The main program sometimes waits with `while (!uart_get(&byte)) {}`. That has to end when a byte comes, with `-O2` too.

## Why it matters at work
This is one of the most common data structures in firmware, and a favourite interview question: one writer, one reader, no lock. It works because each index has exactly one owner. The same ring, with atomics and cache lines on top, moves market data between two threads in trading systems. Audio, network cards and Linux's `io_uring` use it too.
