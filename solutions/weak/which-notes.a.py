from math import sin, cos, pi, sqrt
# Hears every bell, whenever it was struck. But it reads the whole strip again for each note.
while is_open():
    wait()
    strip = take()
    n = len(strip.sound)
    heard = []
    for note in range(1, n // 2):
        a = b = 0
        for i, x in enumerate(strip.sound):
            a += x * cos(2 * pi * note * i / n)
            b += x * sin(2 * pi * note * i / n)
        if sqrt(a * a + b * b) * 2 / n > SOFT * 0.6:
            heard.append(note)
    answer(strip, heard)
