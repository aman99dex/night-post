# Own step for each screw, memory, and it ignores carts. The steps stay as big as at the start.
import math
while is_open():
    mirror = next_mirror()
    n = len(mirror.screws)
    m, v, usual = [0.0] * n, [0.0] * n, 0
    for t in range(1, mirror.looks + 1):
        slopes = look(mirror)
        length = math.hypot(*slopes)
        if t > 5 and length > 10 * usual:
            continue
        usual = max(length, 0.98 * usual)
        turns = []
        for i, s in enumerate(slopes):
            m[i] = 0.9 * m[i] + 0.1 * s
            v[i] = 0.999 * v[i] + 0.001 * s * s
            turns.append(-0.7 * m[i] / (1 - 0.9 ** t) / (math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-12))
        turn(mirror, turns)
    hang(mirror)
