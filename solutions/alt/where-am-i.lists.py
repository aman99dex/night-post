from math import atan2, cos, hypot, sin, pi
x, y, f = START
P = [[0.01, 0, 0], [0, 0.01, 0], [0, 0, 0.001]]
def wrap(a): return atan2(sin(a), cos(a))
def mul(A, B): return [[sum(A[i][k] * B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]
def T(A): return [list(r) for r in zip(*A)]
def move(l, r):
    global x, y, f, P
    l, r = roll(l, r)
    d, t = (l + r) / 2, (r - l) / AXLE
    m = f + t / 2
    F = [[1, 0, -d * sin(m)], [0, 1, d * cos(m)], [0, 0, 1]]
    x += d * cos(m); y += d * sin(m); f = wrap(f + t)
    P = mul(mul(F, P), T(F))
    way = abs(l) + abs(r)
    P[0][0] += 0.01 * way; P[1][1] += 0.01 * way; P[2][2] += 0.003 * way
    see()
    pin(x, y, f)
def see():
    global x, y, f, P
    for s in look():
        dx, dy = s.post.x - x, s.post.y - y
        c, n = cos(f), sin(f)
        h = (c * dx + n * dy, -n * dx + c * dy)
        H = [[-c, -n, h[1]], [n, -c, -h[0]]]
        for i, z in ((0, s.ahead), (1, s.left)):
            # one number at a time
            PH = [sum(P[a][b] * H[i][b] for b in range(3)) for a in range(3)]
            S = sum(H[i][a] * PH[a] for a in range(3)) + 0.5
            e = z - h[i]
            if e * e > 12 * S: continue
            K = [v / S for v in PH]
            x += K[0] * e; y += K[1] * e; f = wrap(f + K[2] * e)
            P = [[P[a][b] - K[a] * PH[b] for b in range(3)] for a in range(3)]
while is_open():
    wait()
    parcel = take()
    while hypot(parcel.x - x, parcel.y - y) > 0.25:
        turn = wrap(atan2(parcel.y - y, parcel.x - x) - f)
        if abs(turn) > 0.05: move(-turn * AXLE / 2, turn * AXLE / 2)
        step = min(2, hypot(parcel.x - x, parcel.y - y))
        move(step, step)
    drop(parcel)
