// The lamp panel: 8 lamps, a pump, and bits of other people.
#include "board.h"
#include "chip.h"
#include "sim.h"

static uint32_t panel, before, history[8];
static int writes;

static uint32_t on_read(uint32_t at, bool looking) {
    (void)looking;
    return at == 0x40020014 ? panel : 0;
}
static void on_write(uint32_t at, uint32_t value) {
    if (at != 0x40020014) return;
    panel = value;
    if (writes < 8) history[writes] = value;
    writes++;
}

static void given(uint32_t value) { panel = before = value; writes = 0; }

static void expect(const char *call, uint32_t want) {
    uint32_t diff = panel ^ want;
    if (diff) {
        wrong("%s went wrong.\n  before:       %s\n  now:          %s\n  should be:    %s", call, twos(before, 32), twos(panel, 32), twos(want, 32));
        uint32_t others = (panel ^ before) & ~(want ^ before);
        if (others >> 11) printf("  Bits above 10 changed. They belong to other people.\n");
        else if (others & 0xFF) printf("  A lamp changed that nobody asked for.\n");
    } else if (writes != 1) {
        wrong("%s is right in the end, but it wrote %d times instead of once.", call, writes);
        for (int i = 0; i < writes && i < 8; i++) printf("  write %d: %s, pump speed %u\n", i + 1, twos(history[i], 32), history[i] >> 8 & 7);
    }
}

int main(void) {
    chip_read = on_read; chip_write = on_write;
    chip_start();
    char call[40];
    const uint32_t start[] = {0x4000025A, 0xBEEF05A5, 0xFFFFFFFF, 0x00000000};
    for (int s = 0; s < 4 && !mistakes; s++) for (int n = 0; n < 8 && !mistakes; n++) {
        uint32_t old = start[s], bit = 1u << n;
        given(old); lamp_on(n); snprintf(call, sizeof call, "lamp_on(%d)", n); expect(call, old | bit);
        given(old); lamp_off(n); snprintf(call, sizeof call, "lamp_off(%d)", n); expect(call, old & ~bit);
        given(old); lamp_toggle(n); snprintf(call, sizeof call, "lamp_toggle(%d)", n); expect(call, old ^ bit);
        given(old);
        bool is = lamp_is_on(n);
        if (is != (old >> n & 1)) wrong("The panel is %s.\n  lamp_is_on(%d) says %s. Lamp 0 is the bit on the far right.", twos(old, 32), n, is ? "true" : "false");
        if (writes) wrong("lamp_is_on(%d) wrote to the panel. Looking should change nothing.", n);
    }
    for (int s = 0; s < 4 && !mistakes; s++) for (uint32_t i = 0; i < 10 && !mistakes; i++) {
        uint32_t level = (i + 5) % 10;
        given(start[s]); pump_speed(level);
        snprintf(call, sizeof call, "pump_speed(%u)", level);
        expect(call, (start[s] & ~(7u << 8)) | (level > 7 ? 7 : level) << 8);
        if (mistakes && (panel >> 8 & 7) != (level > 7 ? 7 : level)) printf("  The pump runs at %u.\n", panel >> 8 & 7);
    }
    if (!mistakes) puts("One lamp at a time, and the pump never stumbled.");
    return mistakes != 0;
}
