// The harbour master's end of the wire.
#define _GNU_SOURCE
#include <signal.h>
#include <stdlib.h>
#ifndef _WIN32
#include <sys/mman.h>
#endif
#include "board.h"
#include "sim.h"

extern int ub_found;

typedef struct { const char *what; report_t r; size_t n; uint8_t wire[24]; } example_t;
static const example_t examples[] = {
    {"pump 7", {7, 215, 0x00012345, "bilge"}, 15, {0xA7, 0x00, 0x07, 0x00, 0xD7, 0x00, 0x01, 0x23, 0x45, 5, 'b', 'i', 'l', 'g', 'e'}},
    {"pump 513, in the frost", {513, -215, 0xFEDCBA98, "north quay 2"}, 22, {0xA7, 0x02, 0x01, 0xFF, 0x29, 0xFE, 0xDC, 0xBA, 0x98, 12, 'n', 'o', 'r', 't', 'h', ' ', 'q', 'u', 'a', 'y', ' ', '2'}},
    {"a pump without a name", {65535, -32768, 0x80000000, ""}, 10, {0xA7, 0xFF, 0xFF, 0x80, 0x00, 0x80, 0x00, 0x00, 0x00, 0}},
};

static const char *hex(const uint8_t *b, size_t n) {
    static char room[2][200]; static int turn;
    char *t = room[turn ^= 1], *p = t;
    *p = 0;
    for (size_t i = 0; i < n && i < 40; i++) p += sprintf(p, "%02X ", b[i]);
    return t;
}

// Two pages of memory. The second one is closed, so whoever reads behind the end of a message is caught.
// Returns the first closed byte.
static uint8_t *closed_door(void) {
    static uint8_t *door;
    if (door) return door;
#ifdef _WIN32
    extern __declspec(dllimport) void *__attribute__((ms_abi)) VirtualAlloc(void *, size_t, uint32_t, uint32_t);
    extern __declspec(dllimport) int __attribute__((ms_abi)) VirtualProtect(void *, size_t, uint32_t, uint32_t *);
    uint32_t old;
    door = VirtualAlloc(NULL, 8192, 0x3000, 4);
    if (door && !VirtualProtect(door + 4096, 4096, 1, &old)) door = NULL;
#else
    door = mmap(NULL, 8192, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (door == MAP_FAILED || mprotect(door + 4096, 4096, PROT_NONE)) door = NULL;
#endif
    if (!door) { puts("The computer gave no memory. Please save once more."); exit(1); }
    return door += 4096;
}
static const uint8_t *at_the_door(const uint8_t *bytes, size_t n) { return memcpy(closed_door() - n, bytes, n); }

static const char *arrived = "nothing";
static void caught(int sig) {
    (void)sig;
    printf("report_read touched memory that is not its own. What had arrived: %s. It looked at a byte behind the end, or it wrote outside *r.\n", arrived);
    exit(1);
}

static void writing(const example_t *e) {
    uint8_t out[64];
    memset(out, 0xEE, sizeof out);
    size_t n = report_write(&e->r, out + 1, e->n < 15 ? e->n : 40);   // an odd address
    if (n != e->n || memcmp(out + 1, e->wire, n)) {
        size_t i = 0;
        while (i < n && i < e->n && out[1 + i] == e->wire[i]) i++;
        wrong("report_write for %s:\n  you sent:     %s\n  it should be: %s\n  The first difference is at byte %zu.", e->what, hex(out + 1, n), hex(e->wire, e->n), i);
        return;
    }
    if (out[0] != 0xEE || out[1 + n] != 0xEE) wrong("report_write for %s also changed a byte outside the report.", e->what);
    for (size_t room = 0; room < e->n; room++) {
        memset(out, 0xEE, sizeof out);
        n = report_write(&e->r, out, room);
        bool touched = false;
        for (size_t i = 0; i < sizeof out; i++) touched |= out[i] != 0xEE;
        if (n || touched) { wrong("The report of %s needs %zu bytes and there was room for %zu. report_write should write nothing and return 0. It returned %zu%s.", e->what, e->n, room, n, touched ? " and wrote something" : ""); return; }
    }
}

static void reading(const example_t *e) {
    arrived = e->what;
    report_t r;
    memset(&r, 0x55, sizeof r);
    if (!report_read(at_the_door(e->wire, e->n), e->n, &r)) { wrong("report_read says that the report of %s is not right, but it is.", e->what); return; }
    r.name[NAME_MAX_LETTERS] = 0;
    if (r.pump != e->r.pump) wrong("Report of %s: the pump should be %u, you read %u.", e->what, e->r.pump, r.pump);
    if (r.tenths != e->r.tenths) wrong("Report of %s: the temperature should be %d tenths, you read %d.", e->what, e->r.tenths, r.tenths);
    if (r.serial != e->r.serial) wrong("Report of %s: the serial number should be 0x%08X, you read 0x%08X.", e->what, e->r.serial, r.serial);
    if (strcmp(r.name, e->r.name)) wrong("Report of %s: the name should be \"%s\", you read \"%.12s\". Does it end with a 0?", e->what, e->r.name, r.name);
}

static void refuse(const char *why, const uint8_t *in, size_t length) {
    report_t r, before;
    memset(&r, 0x55, sizeof r); before = r;
    arrived = why;
    if (report_read(at_the_door(in, length), length, &r)) wrong("report_read said yes to %s.", why);
    else if (memcmp(&r, &before, sizeof r)) wrong("report_read said no to %s, which is right. But it had already changed *r.", why);
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    signal(SIGSEGV, caught);
    for (int i = 0; i < 3 && !mistakes; i++) writing(&examples[i]);
    for (int i = 0; i < 3 && mistakes < 2; i++) reading(&examples[i]);
    if (mistakes) return 1;

    uint8_t b[80];
    const example_t *e = &examples[0];
    #define FRESH (memset(b, 'S', sizeof b), memcpy(b, e->wire, e->n), b)
    for (size_t n = 0; n < e->n; n++) {
        char why[90];
        snprintf(why, sizeof why, "a report that was cut off after %zu of %zu bytes", n, e->n);
        FRESH; refuse(why, b, n);
        if (mistakes) break;
    }
    FRESH; refuse("a report with one byte too many at the end", b, e->n + 1);
    FRESH; b[0] = 0x7A; refuse("a report that begins with 0x7A", b, e->n);
    FRESH; b[9] = 12; refuse("a name of 12 letters when only 5 had arrived. The other 7 come from memory that was never sent", b, e->n);
    FRESH; b[9] = 13; refuse("a name of 13 letters. The struct has room for 12 and the 0", b, 23);
    FRESH; b[9] = 60; refuse("a name of 60 letters. The struct has room for 12", b, 70);
    if (!mistakes && ub_found) puts("The bytes are right on this computer. On another one they may not be, see the lines above.");
    if (!mistakes && !ub_found) puts("Two machines of different make, and both say pump 7.");
    return mistakes || ub_found;
}
