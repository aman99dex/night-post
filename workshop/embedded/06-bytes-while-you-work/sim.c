// The harbour master sends numbered bytes. Some of them arrive in the middle of uart_get.
#include "board.h"
#include "chip.h"
#include "sim.h"

static uint8_t dr;
static bool waiting;          // a byte is in DR
static uint32_t sent, taken;  // how many bytes so far. Byte number n has the value n % 251
static uint32_t lost_before;

static uint32_t on_read(uint32_t at, bool looking) {
    if (at == 0x40011000) return waiting ? 1u << 5 | 0xC0 : 0xC0;
    if (at == 0x40011004) { if (looking) waiting = false; return dr; }
    return 0;
}
static void on_write(uint32_t at, uint32_t v) { (void)at; (void)v; }

static void arrive(void) {
    dr = (uint8_t)(sent++ % 251);
    waiting = true;
    USART1_IRQHandler();
    if (waiting) { wrong("USART1_IRQHandler ended without reading USART1_DR. The hardware still holds the byte and would ring again at once, for ever."); waiting = false; }
}
static void arrive3(void) { arrive(); arrive(); arrive(); }

void wait_for_byte(uint8_t *out);   // in wait.c

static bool got; static uint8_t byte;
static void get(void) { got = uart_get(&byte); }
static void wait_for_one(void) { wait_for_byte(&byte); }

// Take one byte that must be there.
static bool take(const char *when) {
    if (!uart_get(&byte)) { wrong("%s: uart_get found nothing, but byte number %u is missing.", when, taken + 1); return false; }
    if (byte != taken % 251) { wrong("%s: byte number %u should be %u, but uart_get gave %u.", when, taken + 1, taken % 251, byte); return false; }
    taken++;
    return true;
}
static void nothing_left(const char *when) {
    if (uart_get(&byte)) wrong("%s: everything was read, but uart_get gave another byte, %u.", when, byte);
}
// Everybody forgets the past, so that one fault does not spoil the next test.
static void drain(void) { for (int i = 0; i < 300 && uart_get(&byte); i++) {} taken = sent; lost_before = uart_lost(); }

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    nothing_left("Before the first byte");
    for (int i = 0; i < 5; i++) { arrive(); take("One byte at a time"); }
    nothing_left("One byte at a time");
    if (mistakes) return 1;

    for (int round = 0; round < 5 && !mistakes; round++) {
        const char *when = round ? "40 bytes again and again" : "40 bytes while the main program was busy";
        for (int i = 0; i < 40; i++) arrive();
        for (int i = 0; i < 40 && take(when); i++) {}
        if (!mistakes) nothing_left(when);
    }
    if (mistakes) return 1;

    drain();
    for (int i = 0; i < 100; i++) arrive();
    int kept = 0;
    while (kept < 100 && uart_get(&byte) && byte == (taken + (uint32_t)kept) % 251) kept++;
    uint32_t lost = uart_lost() - lost_before;
    if (kept == 0) wrong("100 bytes came in and nobody read. After that uart_get did not give the oldest one. When the ring is full, the new byte has to go, not an old one.");
    else if (kept < 63 || kept > 64) wrong("100 bytes came in and nobody read. %d of the oldest were still there. The ring should hold 63 or 64.", kept);
    else if (lost != 100u - (uint32_t)kept) wrong("100 bytes came in and nobody read. %d were kept, so uart_lost() should go up by %d. It went up by %u.", kept, 100 - kept, lost);

    // Three interrupts in the middle of uart_get, at every instruction, with an empty, a nearly full and a full ring.
    const int fill[] = {1, 0, 2, 61, 63, 64};
    for (int f = 0; f < 6 && !mistakes; f++) for (int turn = 0; turn < 3 && !mistakes; turn++) {
        long n = 1;
        for (long at = 1; at <= n && !mistakes; at++) {
            drain();
            for (int i = 0; i < 1 + turn * 29; i++) { arrive(); uart_get(&byte); }   // begin at another place of the ring
            drain();
            for (int i = 0; i < fill[f]; i++) arrive();
            uint32_t held = (uint32_t)fill[f] - (uart_lost() - lost_before), first = taken;
            n = chip_run(get, arrive3, at, 5000);
            if (n < 0) { wrong("uart_get did not come back."); break; }
            char when[160];
            snprintf(when, sizeof when, "Three bytes arrived after instruction %ld of uart_get, with %u byte%s in the ring", at, held, held == 1 ? "" : "s");
            if (__get_PRIMASK()) { wrong("uart_get left the interrupts off."); break; }
            if (chip_masked_steps) { wrong("uart_get switched interrupts off. It works without, when each index has one owner."); break; }
            if (held && !got) { wrong("%s: it said there is nothing.", when); break; }
            if (got && byte != first % 251) { wrong("%s: it gave %u instead of %u. The place was used again before the byte was copied.", when, byte, first % 251); break; }
            uint32_t added = 3 + (uint32_t)fill[f] - held - (uart_lost() - lost_before);
            for (uint32_t i = got; i < held + added && !mistakes; i++) {
                taken = first + i + (i < held ? 0 : (uint32_t)fill[f] - held);   // what did not fit was counted as lost
                take(when);
            }
            if (!mistakes) nothing_left(when);
        }
    }
    // The main program has nothing to do and waits for a byte in a loop.
    for (long at = 1; at <= 40 && !mistakes; at++) {
        drain();
        if (chip_run(wait_for_one, arrive, at, 5000) < 0)
            wrong("The main program waited in a loop: while (!uart_get(&byte)) {}. A byte came, and nearly 5,000 instructions later it was still waiting. The compiler looked at an index once and never again. It does not know that an interrupt changes it.");
        else if (byte != taken % 251) wrong("The main program waited in a loop for byte %u and got %u.", taken % 251, byte);
    }
    if (!mistakes) puts("Not one byte missing, and the interrupt never had to wait.");
    return mistakes != 0;
}
