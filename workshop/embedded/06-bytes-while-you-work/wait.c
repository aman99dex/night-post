// A part of the main program: it waits for the next byte. The compiler sees it together with task.c,
// so it may put your uart_get right into the loop. Large programs are built like that too.
#include "task.c"

void wait_for_byte(uint8_t *out) {
    while (!uart_get(out)) {
    }
}
