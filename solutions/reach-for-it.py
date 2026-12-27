from math import acos, atan2, cos, hypot, sin

A, B = ARM.upper, ARM.fore


def pose(x, y, side):
    # The two parts and the way to the point make a triangle.
    bend = (x * x + y * y - A * A - B * B) / (2 * A * B)
    if abs(bend) > 1.02:
        return None                      # too far or too near
    elbow = side * acos(max(-1, min(1, bend)))
    shoulder = atan2(y, x) - atan2(B * sin(elbow), A + B * cos(elbow))
    if not LOW <= shoulder <= HIGH:
        return None                      # the beam or the floor is there
    return shoulder, elbow


def points(job):
    if not job.glass:
        return [(job.x, job.y)]
    dx, dy = job.to_x - job.x, job.to_y - job.y
    n = int(hypot(dx, dy) / 2) + 1
    return [(job.x + dx * i / n, job.y + dy * i / n) for i in range(n + 1)]


def plan(job):
    # One side of the elbow for the whole way. Take the side that is near.
    best = None
    for side in (1, -1):
        way = [pose(x, y, side) for x, y in points(job)]
        if None in way:
            continue
        turn = max(abs(way[0][0] - ARM.shoulder), abs(way[0][1] - ARM.elbow))
        if best is None or turn < best[0]:
            best = turn, way
    return best and best[1]


while is_open():
    wait()
    job = take()
    way = plan(job)
    if way is None:
        skip(job)
        continue
    move(*way[0])
    grab(job)
    if job.glass:
        for shoulder, elbow in way[1:]:
            move(shoulder, elbow)
        put(job)
