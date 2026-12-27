# Adam as in the paper, with a small step, a cosine schedule, and clipping at the usual length.
import math

while is_open():
    mirror = next_mirror()
    n, looks = len(mirror.screws), mirror.looks
    m, v = [0.0] * n, [0.0] * n
    usual = None
    for t in range(1, looks + 1):
        g = look(mirror)
        norm = math.sqrt(sum(x * x for x in g))
        if usual is None:
            usual = norm
        if norm > 3 * usual:
            g = [x * usual / norm for x in g]
        else:
            usual = 0.9 * usual + 0.1 * norm
        lr = 0.5 * (1 + math.cos(math.pi * t / looks)) / 2
        for i in range(n):
            m[i] = 0.9 * m[i] + 0.1 * g[i]
            v[i] = 0.999 * v[i] + 0.001 * g[i] ** 2
        turn(mirror, [-lr * (m[i] / (1 - 0.9 ** t)) / (math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8) for i in range(n)])
    hang(mirror)
