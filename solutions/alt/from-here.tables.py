# The same with tables of 3 rows and 4 columns, one for each thing and one for the seat.
from functools import reduce
from math import sin, cos


def times(A, B):
    return tuple(tuple(sum(A[i][k] * B[k][j] for k in range(4)) for j in range(4)) for i in range(4))


LAST = (0, 0, 0, 1)


def move(x, y, z):
    return ((1, 0, 0, x), (0, 1, 0, y), (0, 0, 1, z), LAST)


def turn(a):
    return ((cos(a), 0, sin(a), 0), (0, 1, 0, 0), (-sin(a), 0, cos(a), 0), LAST)


def tilt(a):
    return ((1, 0, 0, 0), (0, cos(a), sin(a), 0), (0, -sin(a), cos(a), 0), LAST)


def scale(s):
    return ((s, 0, 0, 0), (0, s, 0, 0), (0, 0, s, 0), LAST)


def chain(*tables):
    return reduce(times, tables)


def apply(A, p):
    x, y, z = p
    return tuple(A[i][0] * x + A[i][1] * y + A[i][2] * z + A[i][3] for i in range(3))


while is_open():
    picture = next_picture()
    seat = picture.seat
    view = chain(tilt(-seat.tilt), turn(-seat.turn), move(-seat.x, -seat.y, -seat.z))
    model = []
    for n in range(THINGS):
        t = thing(n)
        own = chain(move(t.x, t.y, t.z), turn(t.turn), tilt(t.tilt), scale(t.size))
        if t.on is not None:
            own = times(model[t.on], own)
        model.append(own)
        whole = times(view, own)
        spots = [apply(whole, c) for c in t.corners]
        for k, (i, j) in enumerate(t.edges):
            a, b = spots[i], spots[j]
            if a[2] > b[2]:
                a, b = b, a
            if b[2] <= 0.2:
                continue
            if a[2] < 0.2:
                f = (0.2 - a[2]) / (b[2] - a[2])
                a = tuple(u + (v - u) * f for u, v in zip(a, b))
            line(n, k, (ZOOM * a[0] / a[2], ZOOM * a[1] / a[2]), (ZOOM * b[0] / b[2], ZOOM * b[1] / b[2]))
    show()
