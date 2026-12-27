# Exact, but every thing is compared with every other one.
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
    things = list(picture.things)
    pairs = []
    for i in range(len(things)):
        a = things[i]
        for j in range(i + 1, len(things)):
            b = things[j]
            if touch(a, b):
                pairs.append((a, b))
    noise(picture, pairs)
