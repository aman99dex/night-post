# The elbow is where two circles cross: one around the shoulder, one around the hand.
from math import atan2, cos, hypot, pi, sin, sqrt

def elbows(x, y):
    d = hypot(x, y)
    if d < 1e-9:
        return []
    along = (ARM.upper ** 2 - ARM.fore ** 2 + d * d) / (2 * d)
    side2 = ARM.upper ** 2 - along ** 2
    if side2 < -1:
        return []
    side = sqrt(max(0, side2))
    ux, uy = x / d, y / d
    return [(along * ux - s * uy, along * uy + s * ux) for s in (side, -side)]

def solve(x, y, which):
    found = elbows(x, y)
    if not found:
        return None
    ex, ey = found[which]
    shoulder = atan2(ey, ex)
    if shoulder < LOW or shoulder > HIGH:
        return None
    elbow = atan2(y - ey, x - ex) - shoulder
    return shoulder, (elbow + pi) % (2 * pi) - pi

def route(job, which):
    if not job.glass:
        p = solve(job.x, job.y, which)
        return [p] if p else None
    steps = max(1, round(hypot(job.to_x - job.x, job.to_y - job.y)))
    way = []
    for i in range(steps + 1):
        t = i / steps
        p = solve(job.x + t * (job.to_x - job.x), job.y + t * (job.to_y - job.y), which)
        if p is None:
            return None
        way.append(p)
    return way

while is_open():
    wait()
    job = take()
    ways = [w for w in (route(job, 0), route(job, 1)) if w]
    if not ways:
        skip(job)
        continue
    way = ways[0]
    move(way[0][0], way[0][1])
    grab(job)
    if job.glass:
        for p in way[1:]:
            move(p[0], p[1])
        put(job)
