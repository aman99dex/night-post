# Keeps rolling in the same direction, and never lets one look throw it far. One step size for all screws.
import math
while is_open():
    mirror = next_mirror()
    looks = mirror.looks
    speed = [0.0] * len(mirror.screws)
    top = None
    for t in range(looks):
        slopes = look(mirror)
        length = math.hypot(*slopes)
        top = top or length
        if length > top:
            slopes = [s * top / length for s in slopes]
        speed = [0.9 * v + s for v, s in zip(speed, slopes)]
        turn(mirror, [-0.6 / top * (1 - t / looks) * v for v in speed])
    hang(mirror)
