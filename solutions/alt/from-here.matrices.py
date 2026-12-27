from math import sin, cos
def mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def move(x, y, z): return [[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]]
def scale(s): return [[s, 0, 0, 0], [0, s, 0, 0], [0, 0, s, 0], [0, 0, 0, 1]]
def turn(a): return [[cos(a), 0, sin(a), 0], [0, 1, 0, 0], [-sin(a), 0, cos(a), 0], [0, 0, 0, 1]]
def tilt(a): return [[1, 0, 0, 0], [0, cos(a), sin(a), 0], [0, -sin(a), cos(a), 0], [0, 0, 0, 1]]
def world(n, cards):
    t = cards[n]
    m = mul(move(t.x, t.y, t.z), mul(turn(t.turn), mul(tilt(t.tilt), scale(t.size))))
    return m if t.on is None else mul(world(t.on, cards), m)
def cut(a, b, near=0.02):
    if a[2] < near and b[2] < near: return None
    if a[2] < near:
        f = (near - a[2]) / (b[2] - a[2]); a = [a[i] + f * (b[i] - a[i]) for i in range(3)]
    if b[2] < near:
        f = (near - b[2]) / (a[2] - b[2]); b = [b[i] + f * (a[i] - b[i]) for i in range(3)]
    return (ZOOM * a[0] / a[2], ZOOM * a[1] / a[2]), (ZOOM * b[0] / b[2], ZOOM * b[1] / b[2])
while is_open():
    p = next_picture()
    s = p.seat
    view = mul(tilt(-s.tilt), mul(turn(-s.turn), move(-s.x, -s.y, -s.z)))
    cards = [thing(n) for n in range(THINGS)]
    for n in range(THINGS):
        m = mul(view, world(n, cards))
        pts = [[sum(m[i][k] * v for k, v in enumerate((*c, 1))) for i in range(3)] for c in cards[n].corners]
        for k, (i, j) in enumerate(cards[n].edges):
            q = cut(pts[i], pts[j])
            if q: line(n, k, q[0], q[1])
    show()
