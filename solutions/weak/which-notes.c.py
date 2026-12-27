from math import sin, cos, pi, sqrt
# Only every fourth number: high notes come back as low ones.
while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    step = max(1, n // 256)
    part = strip.sound[::step]
    m = len(part)
    heard = []
    for note in range(1, m // 2):
        a = b = 0
        for i, x in enumerate(part):
            a += x * cos(2 * pi * note * i / m)
            b += x * sin(2 * pi * note * i / m)
        if sqrt(a * a + b * b) * 2 / m > SOFT * 0.6:
            heard.append(note)
    answer(strip, heard)
