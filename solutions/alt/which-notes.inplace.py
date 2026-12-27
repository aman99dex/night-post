import math
# The textbook loop version: reorder by reversed bits, then butterflies in place, with the usual minus sign.
def fft(re):
    n = len(re)
    re = list(re)
    im = [0.0] * n
    j = 0
    for i in range(1, n):
        bit = n >> 1
        while j & bit:
            j ^= bit
            bit >>= 1
        j |= bit
        if i < j:
            re[i], re[j] = re[j], re[i]
    size = 2
    while size <= n:
        half = size // 2
        for start in range(0, n, size):
            for k in range(half):
                w = -2 * math.pi * k / size
                c, s = math.cos(w), math.sin(w)
                u, v = start + k, start + k + half
                tr = re[v] * c - im[v] * s
                ti = re[v] * s + im[v] * c
                re[v], im[v] = re[u] - tr, im[u] - ti
                re[u], im[u] = re[u] + tr, im[u] + ti
        size *= 2
    return re, im

while is_open():
    wait()
    strip = take()
    re, im = fft(strip.sound)
    n = len(re)
    answer(strip, [k for k in range(1, n // 2) if math.hypot(re[k], im[k]) > SOFT * n / 4])
