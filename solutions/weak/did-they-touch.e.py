# Compares the boxes around the two ways, and not the ways themselves.
def box(a):
    return (min(a.x, a.x + a.dx) - a.r, max(a.x, a.x + a.dx) + a.r,
            min(a.y, a.y + a.dy) - a.r, max(a.y, a.y + a.dy) + a.r)


while is_open():
    picture = next_picture()
    pairs = []
    near = []
    for a in sorted(picture.things, key=lambda t: box(t)[0]):
        p = box(a)
        near = [b for b in near if box(b)[1] >= p[0]]
        for b in near:
            q = box(b)
            if q[2] <= p[3] and p[2] <= q[3]:
                pairs.append((a, b))
        near.append(a)
    noise(picture, pairs)
