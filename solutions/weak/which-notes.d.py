# The start, with abs(): a bell can also swing the other way. The fast halving, but only the sin sums are used.
from math import sin, cos, pi
def sums(x):
    n = len(x)
    if n == 1:
        return [(x[0], 0)]
    even, odd, out = sums(x[0::2]), sums(x[1::2]), [None] * n
    for k in range(n // 2):
        a, b = even[k]
        c, d = odd[k]
        co, si = cos(2 * pi * k / n), sin(2 * pi * k / n)
        p, q = c * co - d * si, c * si + d * co
        out[k], out[k + n // 2] = (a + p, b + q), (a - p, b - q)
    return out
while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    all_sums = sums(strip.sound)
    answer(strip, [k for k in range(1, n // 2) if abs(all_sums[k][1]) * 2 / n > SOFT * 0.6])
