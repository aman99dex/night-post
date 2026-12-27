# Sort by the left end, and compare only things whose stretches overlap.
def touch(a, b):
    x, y = b.x - a.x, b.y - a.y
    vx, vy = b.dx - a.dx, b.dy - a.dy
    speed = vx * vx + vy * vy
    t = 0
    if speed > 0:
        t = max(0, min(1, -(x * vx + y * vy) / speed))
    return (x + vx * t) ** 2 + (y + vy * t) ** 2 <= (a.r + b.r) ** 2


def left(a):
    return min(a.x, a.x + a.dx) - a.r


def right(a):
    return max(a.x, a.x + a.dx) + a.r


while is_open():
    picture = next_picture()
    pairs = []
    near = []
    for a in sorted(picture.things, key=left):
        near = [b for b in near if right(b) >= left(a)]
        for b in near:
            if touch(a, b):
                pairs.append((a, b))
        near.append(a)
    noise(picture, pairs)
