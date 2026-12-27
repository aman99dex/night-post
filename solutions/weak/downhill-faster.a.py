# A step that fits this mirror: small enough not to fly away.
import math
while is_open():
    mirror = next_mirror()
    rate = None
    while mirror.looks > 0:
        slopes = look(mirror)
        if rate is None:
            rate = 5 / math.hypot(*slopes)
        turn(mirror, [-rate * s for s in slopes])
    hang(mirror)
