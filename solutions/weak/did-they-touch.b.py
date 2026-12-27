# Quick, but looks only at the end of the way.
CELL = 4
while is_open():
    picture = next_picture()
    cells = {}
    pairs = set()
    for a in picture.things:
        x, y = a.x + a.dx, a.y + a.dy
        for i in range(int((x - a.r) // CELL), int((x + a.r) // CELL) + 1):
            for j in range(int((y - a.r) // CELL), int((y + a.r) // CELL) + 1):
                here = cells.setdefault((i, j), [])
                for b in here:
                    u, v = b.x + b.dx - x, b.y + b.dy - y
                    if u * u + v * v <= (a.r + b.r) ** 2:
                        pairs.add((b.n, a.n))
                here.append(a)
    noise(picture, pairs)
