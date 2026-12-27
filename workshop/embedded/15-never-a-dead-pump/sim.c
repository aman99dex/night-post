// A pump that loses its power at the worst moments.
#include <string.h>
#include "board.h"
#include "sim.h"

static slot_t flash[2];
static const char *story;
static int burned;   // bits that were cleared since the last start

const slot_t *slot(int n) {
    if (n == 0 || n == 1) return &flash[n];
    wrong("There is no slot %d.", n);
    return &flash[0];
}

static uint32_t real_crc(const uint8_t *d, uint32_t n) {
    uint32_t c = ~0u;
    while (n--) { c ^= *d++; for (int i = 0; i < 8; i++) c = c >> 1 ^ (c & 1 ? 0xEDB88320u : 0); }
    return ~c;
}
uint32_t crc32(const uint8_t *data, uint32_t length) {
    for (int s = 0; s < 2; s++) if (data == flash[s].program && length <= SLOT_SPACE) return real_crc(data, length);
    if (data == flash[0].program || data == flash[1].program)
        wrong("%s: crc32 was asked for %u bytes. A slot has only %u. On the pump this reads past the end of the memory, the chip stops, and it does the same after every restart.", story, length, SLOT_SPACE);
    else wrong("%s: crc32 should be asked about the bytes in program, from the first one on.", story);
    return 0;
}
void flash_clear(const uint32_t *word, uint32_t bits) {
    for (int s = 0; s < 2; s++) if (word == &flash[s].tries) {
        burned += __builtin_popcount(flash[s].tries & bits);
        flash[s].tries &= ~bits;
        return;
    }
    wrong("%s: flash_clear changed something that is not the field tries.", story);
}

static void empty(int n) { memset(&flash[n], 0xFF, sizeof flash[n]); }
static void fill(int n, uint32_t version, bool confirmed, uint32_t tries) {
    empty(n);
    slot_t *s = &flash[n];
    s->magic = SLOT_MAGIC; s->version = version; s->size = 1000 + version;
    for (uint32_t i = 0; i < s->size; i++) s->program[i] = (uint8_t)(i * version + n);
    s->crc = real_crc(s->program, s->size);
    if (confirmed) s->confirmed = 0;
    s->tries = tries;
}

static const char *place(int n) { return n == 0 ? "slot 0" : n == 1 ? "slot 1" : "-1, no slot"; }

// One start. `uses` is how many tries it should use up.
static bool start(int want, int uses) {
    if (mistakes) return false;
    burned = 0;
    uint32_t other = want < 0 ? 0 : flash[1 - want].tries;
    int got = boot_choose();
    if (mistakes) return false;
    if (got != want) wrong("%s.\n  You chose:    %s\n  It should be: %s", story, place(got), place(want));
    else if (want >= 0 && flash[1 - want].tries != other) wrong("%s. You started the right slot, but took a try from the other one.", story);
    else if (burned != uses) wrong("%s. You started the right slot. It should use up %s, but %d %s used.", story, uses ? "one try" : "no try, because it is confirmed", burned, burned == 1 ? "was" : "were");
    return !mistakes;
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    for (int old = 0; old < 2 && !mistakes; old++) {
        int new = 1 - old;
        slot_t *n = &flash[new];
        #define BOTH (fill(old, 4, true, 6), fill(new, 5, false, 0xFFFFFFFF))
        story = "Version 4 runs well. Version 5 was written, but the power went off, and the second half of its bytes is missing";
        BOTH; memset(n->program + 500, 0xFF, sizeof n->program - 500); start(old, 0);
        story = "Version 4 runs well. The other slot was never used, all its bits are 1";
        BOTH; empty(new); start(old, 0);
        story = "The magic of version 5 is right, but the power went off before its size was written";
        BOTH; n->size = 0xFFFFFFFF; start(old, 0);
        story = "Version 5 says that it has 4,097 bytes";
        BOTH; n->size = SLOT_SPACE + 1; start(old, 0);
        story = "Version 5 says that it has 0 bytes";
        BOTH; n->size = 0; n->crc = 0; start(old, 0);
        story = "Version 5 has everything right except the magic";
        BOTH; n->magic = 0; start(old, 0);
        story = "Both versions run well and are confirmed";
        BOTH; n->confirmed = 0; n->tries = 3; start(new, 0);
        story = "Version 5 is confirmed. It needed all three tries for that";
        BOTH; n->confirmed = 0; n->tries = 0xFFFFFFF8; start(new, 0);
        story = "Version 5 is new, healthy and not confirmed. This is its first start";
        BOTH; start(new, 1);
        story = "Version 5 crashed, and this is its second start";
        start(new, 1);
        story = "Version 5 crashed twice, and this is its third start";
        start(new, 1);
        story = "Version 5 crashed three times. All its tries are used, and version 4 still works";
        start(old, 0); start(old, 0);
        story = "The power went off while version 5 was being confirmed. Only half of the bits in confirmed are 0, and it has tries left";
        BOTH; n->confirmed = 0xFFFF0000; start(new, 1);
        story = "The power went off while version 5 was being confirmed. Only half of the bits in confirmed are 0, and no try is left";
        BOTH; n->confirmed = 0xFFFF0000; n->tries = 0xFFFFFFF8; start(old, 0);
        story = "Version 5 is alone, not confirmed, with one try left";
        BOTH; empty(old); n->tries = 0xFFFFFFFC; start(new, 1);
        story = "Version 5 is alone and has no try left";
        start(-1, 0);
        story = "Both slots are empty";
        empty(0); empty(1); start(-1, 0);
        story = "Both programs are damaged";
        BOTH; flash[0].program[7] ^= 1; flash[1].program[9] ^= 1; start(-1, 0);
        story = "Version 5 fills its slot to the last byte";
        BOTH; n->size = SLOT_SPACE; n->crc = real_crc(n->program, SLOT_SPACE); start(new, 1);
    }
    if (!mistakes) puts("Nineteen bad days, in both slots. The pump started every time that it could.");
    return mistakes != 0;
}
