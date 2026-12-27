# Adds up the angles of everything below.
from math import sin, cos

NEAR = 0.05


def turned(p, a):
    x, y, z = p
    return (x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a))


def tilted(p, a):
    x, y, z = p
    return (x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a))


def on_stage(p, t, cards):
    turn, tilt, size, place = t.turn, t.tilt, t.size, (t.x, t.y, t.z)
    while t.on is not None:
        t = cards[t.on]
        x, y, z = turned(tilted((place[0] * t.size, place[1] * t.size, place[2] * t.size), t.tilt), t.turn)
        place = (x + t.x, y + t.y, z + t.z)
        turn += t.turn
        tilt += t.tilt
        size *= t.size
    x, y, z = turned(tilted((p[0] * size, p[1] * size, p[2] * size), tilt), turn)
    return (x + place[0], y + place[1], z + place[2])


def from_seat(p, seat):
    # Everything backwards: first the place, then the turn, then the tilt.
    x, y, z = p
    return tilted(turned((x - seat.x, y - seat.y, z - seat.z), -seat.turn), -seat.tilt)


def cut(a, b):
    # a is behind the eye and b is in front. Go from a to b until just in front.
    part = (NEAR - a[2]) / (b[2] - a[2])
    return (a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, NEAR)


def on_canvas(p):
    return (ZOOM * p[0] / p[2], ZOOM * p[1] / p[2])


while is_open():
    picture = next_picture()
    cards = {n: thing(n) for n in range(THINGS)}
    for n in range(THINGS):
        t = cards[n]
        spots = [from_seat(on_stage(c, t, cards), picture.seat) for c in t.corners]
        for k, (i, j) in enumerate(t.edges):
            a, b = spots[i], spots[j]
            if a[2] < NEAR and b[2] < NEAR:
                continue
            if a[2] < NEAR:
                a = cut(a, b)
            elif b[2] < NEAR:
                b = cut(b, a)
            line(n, k, on_canvas(a), on_canvas(b))
    show()
