# Right, but it reads the cards again for every corner.
from math import sin, cos

NEAR = 0.05


def turned(p, a):
    x, y, z = p
    return (x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a))


def tilted(p, a):
    x, y, z = p
    return (x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a))


def on_stage(p, t, cards):
    # Size, tilt and turn round its own middle, and only then its place.
    # Then the same again for the thing it stands on.
    while True:
        x, y, z = p
        x, y, z = turned(tilted((x * t.size, y * t.size, z * t.size), t.tilt), t.turn)
        p = (x + t.x, y + t.y, z + t.z)
        if t.on is None:
            return p
        t = thing(t.on)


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
    cards = {}
    for n in range(THINGS):
        t = thing(n)
        spots = [from_seat(on_stage(c, thing(n), cards), picture.seat) for c in t.corners]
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
