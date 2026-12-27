from math import sin, cos, pi, sqrt
# A quarter of the strip is much quicker. It can only tell every fourth note.
while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    m = min(n, 256)
    part = strip.sound[:m]
    heard = []
    for note in range(1, m // 2):
        a = b = 0
        for i, x in enumerate(part):
            a += x * cos(2 * pi * note * i / m)
            b += x * sin(2 * pi * note * i / m)
        if sqrt(a * a + b * b) * 2 / m > SOFT * 0.6:
            heard.append(note * n // m)
    answer(strip, heard)
