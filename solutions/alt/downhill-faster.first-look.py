# Measures each pair of screws once, then rolls with a memory and slows down.
while is_open():
    mirror = next_mirror()
    looks = mirror.looks
    slopes = look(mirror)
    fit = [5 / max(abs(slopes[i]), abs(slopes[i ^ 1])) for i in range(len(slopes))]
    speed = [0.0] * len(slopes)
    for t in range(1, looks):
        slopes = [s * f for s, f in zip(look(mirror), fit)]
        if max(abs(s) for s in slopes) > 40:
            continue
        speed = [0.9 * v + s for v, s in zip(speed, slopes)]
        rate = 0.2 * (1 - t / looks)
        turn(mirror, [-rate * v for v in speed])
    hang(mirror)
