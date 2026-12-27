import math

RATE = 0.7

while is_open():
    mirror = next_mirror()
    n = len(mirror.screws)
    looks = mirror.looks
    drift = [0.0] * n       # where the slopes point on average
    size = [0.0] * n        # how big the squared slopes are on average
    usual = 0
    for t in range(1, looks + 1):
        slopes = look(mirror)
        length = math.hypot(*slopes)
        if t > 5 and length > 10 * usual:
            continue        # a cart went by. Forget this look
        usual = max(length, 0.98 * usual)
        rate = RATE * (1 - t / looks)       # big steps first, small ones at the end
        turns = []
        for i, s in enumerate(slopes):
            drift[i] = 0.9 * drift[i] + 0.1 * s
            size[i] = 0.999 * size[i] + 0.001 * s * s
            a = drift[i] / (1 - 0.9 ** t)
            b = size[i] / (1 - 0.999 ** t)
            turns.append(-rate * a / (math.sqrt(b) + 1e-12))
        turn(mirror, turns)
    hang(mirror)
