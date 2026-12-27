# The exact test, but each thing is filed only where it starts.
CELL = 4


def touch(a, b):
    x, y = b.x - a.x, b.y - a.y
    vx, vy = b.dx - a.dx, b.dy - a.dy
    speed = vx * vx + vy * vy
    t = 0
    if speed > 0:
        t = max(0, min(1, -(x * vx + y * vy) / speed))
    return (x + vx * t) ** 2 + (y + vy * t) ** 2 <= (a.r + b.r) ** 2


while is_open():
    picture = next_picture()
    cells = {}
    pairs = []
    for a in picture.things:
        i, j = int(a.x // CELL), int(a.y // CELL)
        for u in (i - 1, i, i + 1):
            for v in (j - 1, j, j + 1):
                for b in cells.get((u, v), ()):
                    if touch(a, b):
                        pairs.append((b, a))
        cells.setdefault((i, j), []).append(a)
    noise(picture, pairs)
