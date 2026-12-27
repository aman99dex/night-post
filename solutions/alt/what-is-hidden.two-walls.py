# two frame buffers z[y][x] and colour[y][x], flushed at the end
def edge(p, q, x, y):
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
def draw(sheets):
    z = [[float('inf') for _ in range(WIDE)] for _ in range(HIGH)]
    col = [[0 for _ in range(WIDE)] for _ in range(HIGH)]
    for s in sheets:
        a, b, c = s.a, s.b, s.c
        area = edge(a, b, c[0], c[1])
        if area == 0 or (area < 0 and not s.both_sides):
            continue
        for y in range(max(0, int(min(a[1], b[1], c[1]))), min(HIGH, int(max(a[1], b[1], c[1])) + 1)):
            for x in range(max(0, int(min(a[0], b[0], c[0]))), min(WIDE, int(max(a[0], b[0], c[0])) + 1)):
                u, v, w = edge(b, c, x, y) / area, edge(c, a, x, y) / area, edge(a, b, x, y) / area
                if u >= 0 and v >= 0 and w >= 0:
                    far = u * a[2] + v * b[2] + w * c[2]
                    if far < z[y][x]:
                        z[y][x] = far
                        col[y][x] = s.colour
    for y in range(HIGH):
        for x in range(WIDE):
            if col[y][x]:
                paint(x, y, col[y][x])
