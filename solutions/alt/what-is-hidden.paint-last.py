# First finds out what is nearest at each lamp, then paints every lamp once.
def side(p, q, x, y):
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])

def draw(sheets):
    near = {}
    for sheet in sheets:
        a, b, c = sheet.a, sheet.b, sheet.c
        whole = side(a, b, c[0], c[1])
        if whole == 0 or (whole < 0 and not sheet.both_sides):
            continue               # the back of a solid thing: its front hides it
        left, right = min(a[0], b[0], c[0]), max(a[0], b[0], c[0])
        top, bottom = min(a[1], b[1], c[1]), max(a[1], b[1], c[1])
        for y in range(max(0, int(top)), min(HIGH, int(bottom) + 1)):
            for x in range(max(0, int(left)), min(WIDE, int(right) + 1)):
                u = side(b, c, x, y) / whole
                v = side(c, a, x, y) / whole
                w = side(a, b, x, y) / whole
                if u >= 0 and v >= 0 and w >= 0:
                    far = u * a[2] + v * b[2] + w * c[2]
                    if (x, y) not in near or far < near[x, y][0]:
                        near[x, y] = (far, sheet.colour)
    for (x, y), (far, colour) in near.items():
        paint(x, y, colour)
