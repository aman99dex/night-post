CELL = 10


def touch(a, b):
    # Stand on a and watch b go by. When is it nearest?
    x, y = b.x - a.x, b.y - a.y
    vx, vy = b.dx - a.dx, b.dy - a.dy
    speed = vx * vx + vy * vy
    t = 0
    if speed > 0:
        t = max(0, min(1, -(x * vx + y * vy) / speed))
    x += vx * t
    y += vy * t
    return x * x + y * y <= (a.r + b.r) ** 2


while is_open():
    picture = next_picture()
    cells = {}
    pairs = set()
    for a in picture.things:
        # Every cell that the whole way of this thing can touch.
        left = int((min(a.x, a.x + a.dx) - a.r) // CELL)
        right = int((max(a.x, a.x + a.dx) + a.r) // CELL)
        low = int((min(a.y, a.y + a.dy) - a.r) // CELL)
        high = int((max(a.y, a.y + a.dy) + a.r) // CELL)
        for i in range(left, right + 1):
            for j in range(low, high + 1):
                if (i, j) not in cells:
                    cells[(i, j)] = []
                for b in cells[(i, j)]:
                    if touch(a, b):
                        pairs.add((b.n, a.n))
                cells[(i, j)].append(a)
    noise(picture, pairs)
