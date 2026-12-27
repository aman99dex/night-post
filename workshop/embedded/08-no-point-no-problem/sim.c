// Checks the calculation of the pump against exact 64-bit arithmetic.
#include <stdlib.h>
#include "board.h"
#include "sim.h"

extern int ub_found;

static double real(int64_t q) { return (double)q / 65536; }

static void mul(q16_t a, q16_t b) {
    if (mistakes >= 2) return;
    int64_t exact = (int64_t)a * b, r = q16_mul(a, b);   // exact counts steps of 1/65536 of 1/65536
    if (exact > (int64_t)Q16_MAX * 65536 + 32768 || exact < (int64_t)Q16_MIN * 65536 - 32768) {
        q16_t edge = exact > 0 ? Q16_MAX : Q16_MIN;
        if (r != edge) wrong("%.6g times %.6g is %.6g. That does not fit, so the result should be %s, about %.6g. You gave %.6g.", real(a), real(b), real(a) * real(b), exact > 0 ? "Q16_MAX" : "Q16_MIN", real(edge), real(r));
    } else if (llabs(r * 65536 - exact) > 32768 && !((r == Q16_MAX || r == Q16_MIN) && llabs(r * 65536 - exact) <= 65536)) {
        double off = (double)(r * 65536 - exact) / 65536;
        if (off > -2 && off < 2) wrong("%.6g times %.6g is %.2f steps. You gave %lld steps. That is wrong by %.2f steps. Nearest means at most half a step.", real(a), real(b), (double)exact / 65536, (long long)r, off);
        else wrong("%.6g times %.6g should be about %.6g. You gave %.6g.", real(a), real(b), real(a) * real(b), real(r));
    }
}
static void divide(q16_t a, q16_t b) {
    if (mistakes >= 4) return;
    int64_t r = q16_div(a, b);
    if (b == 0) {
        if (r != (a >= 0 ? Q16_MAX : Q16_MIN)) wrong("%.6g divided by 0 should be %s. You gave %.6g.", real(a), a >= 0 ? "Q16_MAX" : "Q16_MIN", real(r));
        return;
    }
    int64_t top = (int64_t)a * 65536, whole = top / b;
    if (whole > Q16_MAX || whole < Q16_MIN) {
        if (r != (whole > 0 ? Q16_MAX : Q16_MIN)) wrong("%.6g divided by %.6g does not fit. It should be %s, but you gave %.6g.", real(a), real(b), whole > 0 ? "Q16_MAX" : "Q16_MIN", real(r));
    } else if (llabs(r * b - top) >= llabs((int64_t)b)) wrong("%.6g divided by %.6g should be about %.6g. You gave %.6g.", real(a), real(b), real(a) / real(b), real(r));
}

int main(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    const q16_t some[] = {0, 65536, 98304, -16384, 1, -1, 3, -3, 40000, -40000, 13107, 6553600, -6553600, 200 * 65536, -200 * 65536, Q16_MAX, Q16_MIN, Q16_MIN + 1};
    enum { N = sizeof some / sizeof *some };
    for (int i = 1; i < N; i++) for (int k = 1; k < N; k++) mul(some[i], some[k]);
    uint64_t x = 88172645463325252u;
    for (int i = 0; i < 20000; i++) {
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        q16_t a = (int32_t)(uint32_t)x, b = (int32_t)(uint32_t)(x >> 32);
        mul(a >> (x % 20), b >> (x / 32 % 20));
    }
    for (int i = 0; i < N; i++) for (int k = 0; k < N; k++) { mul(some[i], some[k]); divide(some[i], some[k]); }
    for (int i = 0; i < 20000; i++) {
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        divide((int32_t)(uint32_t)x >> (x / 64 % 20), (int32_t)(uint32_t)(x >> 32) >> (x / 2048 % 20));
    }
    if (!mistakes && ub_found) puts("The results are right on this computer, but only by luck. See the lines above.");
    if (!mistakes && !ub_found) puts("Not a single float, and the pump runs smoothly.");
    return mistakes || ub_found;
}
