# Looks at eight moments on the way instead of one.
CELL = 4
PARTS = 8
while is_open():
    picture = next_picture()
    pairs = set()
    things = list(picture.things)
    for k in range(1, PARTS + 1):
        t = k / PARTS
        cells = {}
        for a in things:
            x, y = a.x + a.dx * t, a.y + a.dy * t
            for i in range(int((x - a.r) // CELL), int((x + a.r) // CELL) + 1):
                for j in range(int((y - a.r) // CELL), int((y + a.r) // CELL) + 1):
                    here = cells.setdefault((i, j), [])
                    for b in here:
                        u, v = b.x + b.dx * t - x, b.y + b.dy * t - y
                        if u * u + v * v <= (a.r + b.r) ** 2:
                            pairs.add((b.n, a.n))
                    here.append(a)
    noise(picture, pairs)
