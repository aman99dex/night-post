# The famous recipe with its usual numbers, and steps that shrink. It believes every look.
import math
while is_open():
    mirror = next_mirror()
    n = len(mirror.screws)
    looks = mirror.looks
    m, v = [0.0] * n, [0.0] * n
    for t in range(1, looks + 1):
        turns = []
        for i, s in enumerate(look(mirror)):
            m[i] = 0.9 * m[i] + 0.1 * s
            v[i] = 0.999 * v[i] + 0.001 * s * s
            turns.append(-0.7 * (1 - t / looks) * m[i] / (1 - 0.9 ** t) / (math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-12))
        turn(mirror, turns)
    hang(mirror)
