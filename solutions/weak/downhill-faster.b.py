# Each screw gets its own step size, and the steps get smaller. But it has no memory of the direction.
while is_open():
    mirror = next_mirror()
    looks = mirror.looks
    first = None
    for t in range(looks):
        slopes = look(mirror)
        if first is None:
            top = [max(abs(slopes[i]), abs(slopes[i ^ 1])) for i in range(len(slopes))]
            first = [2 / x for x in top]
        if any(abs(s) * f > 20 for s, f in zip(slopes, first)):
            continue
        turn(mirror, [-f * s * (1 - t / looks) for s, f in zip(slopes, first)])
    hang(mirror)
