# No halving at all. In every fourth number high notes fold down onto low ones,
# so a short strip names a few suspects, and only those are tested on the whole strip.
from math import sin, cos, pi, sqrt

def size(xs, note):
    a = b = 0
    m = len(xs)
    for i, x in enumerate(xs):
        t = 2 * pi * note * i / m
        a += x * cos(t)
        b += x * sin(t)
    return sqrt(a * a + b * b) * 2 / m

while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    m = n // 4 if n > 256 else n
    few = strip.sound[::n // m]
    suspects = set()
    for low in range(m // 2 + 1):
        # The two ends can hide a bell completely, so they are always suspects.
        if low in (0, m // 2) or size(few, low) > SOFT * 0.5:
            for fold in range(0, n // 2 + m, m):
                suspects.add(fold + low)
                suspects.add(fold - low)
    answer(strip, [k for k in suspects if 1 <= k < n // 2 and size(strip.sound, k) > SOFT * 0.6])
