# Far things first, near things over them. No list of distances needed.
def side(p, q, x, y):
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])

def draw(sheets):
    def middle(sheet):
        return (sheet.a[2] + sheet.b[2] + sheet.c[2]) / 3
    for sheet in sorted(sheets, key=middle, reverse=True):
        a, b, c = sheet.a, sheet.b, sheet.c
        whole = side(a, b, c[0], c[1])
        if whole == 0 or (whole < 0 and not sheet.both_sides):
            continue
        for y in range(max(0, int(min(a[1], b[1], c[1]))), min(HIGH, int(max(a[1], b[1], c[1])) + 1)):
            for x in range(max(0, int(min(a[0], b[0], c[0]))), min(WIDE, int(max(a[0], b[0], c[0])) + 1)):
                if side(b, c, x, y) / whole >= 0 and side(c, a, x, y) / whole >= 0 and side(a, b, x, y) / whole >= 0:
                    paint(x, y, sheet.colour)
