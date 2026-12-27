from math import sin, cos, pi, sqrt

# Halve the strip again and again, and use every half sum twice.
def sums(x):
    n = len(x)
    if n == 1:
        return [(x[0], 0)]
    even = sums(x[0::2])
    odd = sums(x[1::2])
    out = [None] * n
    for k in range(n // 2):
        a, b = even[k]
        c, d = odd[k]
        co, si = cos(2 * pi * k / n), sin(2 * pi * k / n)
        p, q = c * co - d * si, c * si + d * co
        out[k] = (a + p, b + q)
        out[k + n // 2] = (a - p, b - q)
    return out

while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    heard = []
    for note, (a, b) in enumerate(sums(strip.sound)):
        if 0 < note < n // 2 and sqrt(a * a + b * b) * 2 / n > SOFT * 0.6:
            heard.append(note)
    answer(strip, heard)
