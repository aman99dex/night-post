# No memory of the direction: divide each slope by its usual size, and shrink the steps.
import math

while is_open():
    mirror = next_mirror()
    looks = mirror.looks
    size = [0.0] * len(mirror.screws)
    for t in range(looks):
        slopes = look(mirror)
        if t == 0:
            size = [s * s for s in slopes]
        if any(s * s > 400 * v for s, v in zip(slopes, size)) and t > 5:
            continue
        size = [0.95 * v + 0.05 * s * s for v, s in zip(size, slopes)]
        rate = 0.5 * (1 - t / looks)
        turn(mirror, [-rate * s / math.sqrt(v) for s, v in zip(slopes, size)])
    hang(mirror)
