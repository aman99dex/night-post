#include "board.h"

static q16_t fit(int64_t x) {
    if (x > Q16_MAX) return Q16_MAX;
    if (x < Q16_MIN) return Q16_MIN;
    return (q16_t)x;
}

q16_t q16_mul(q16_t a, q16_t b) {
    double product = (double)a * b / Q16_ONE;
    return fit((int64_t)(product < 0 ? product - 0.5 : product + 0.5));
}

q16_t q16_div(q16_t a, q16_t b) {
    if (b == 0) return a >= 0 ? Q16_MAX : Q16_MIN;
    return fit((int64_t)a * Q16_ONE / b);
}
