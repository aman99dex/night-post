from math import acos, atan2, cos, hypot, sin

# Refuses everything beyond the exact reach, and uses small steps.
def ik(x, y, sign):
    L1, L2 = ARM.upper, ARM.fore
    c = (x ** 2 + y ** 2 - L1 ** 2 - L2 ** 2) / (2 * L1 * L2)
    if c < -1 or c > 1:
        return None
    t2 = sign * acos(c)
    t1 = atan2(y, x) - atan2(L2 * sin(t2), L1 + L2 * cos(t2))
    return (t1, t2) if LOW <= t1 <= HIGH else None

while is_open():
    wait()
    job = take()
    way = None
    for sign in (1, -1):
        if way is None:
            pts = [(job.x, job.y)]
            if job.glass:
                n = 80
                pts = [(job.x + (job.to_x - job.x) * k / n, job.y + (job.to_y - job.y) * k / n) for k in range(n + 1)]
            angles = [ik(x, y, sign) for x, y in pts]
            if all(angles):
                way = angles
    if way is None:
        skip(job)
        continue
    for i, (a, b) in enumerate(way):
        move(a, b)
        if i == 0:
            grab(job)
    if job.glass:
        put(job)
