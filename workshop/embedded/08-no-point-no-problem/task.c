#include "board.h"

q16_t q16_mul(q16_t a, q16_t b) {
    return (a * b) >> 16;
}

q16_t q16_div(q16_t a, q16_t b) {
    if (b == 0) return 0;
    return (a / b) << 16;
}
