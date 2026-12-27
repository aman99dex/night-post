# The numeric way: guess the angles, look at the miss, correct both joints. Done in thought.
from math import cos, hypot, sin, pi

def solve(x, y, s, e):
    A, B = ARM.upper, ARM.fore
    for _ in range(60):
        hx = A * cos(s) + B * cos(s + e)
        hy = A * sin(s) + B * sin(s + e)
        mx, my = x - hx, y - hy
        if hypot(mx, my) < 0.05:
            break
        # damped least squares with the 2 by 2 table of slopes
        a, b = -hy, -B * sin(s + e)
        c, d = hx, B * cos(s + e)
        p, q, r = a * a + b * b + 1, a * c + b * d, c * c + d * d + 1
        det = p * r - q * q
        u, v = (r * mx - q * my) / det, (p * my - q * mx) / det
        s += max(-0.4, min(0.4, a * u + c * v))
        e += max(-0.4, min(0.4, b * u + d * v))
    e = (e + pi) % (2 * pi) - pi
    s = (s + pi) % (2 * pi) - pi
    hx = A * cos(s) + B * cos(s + e)
    hy = A * sin(s) + B * sin(s + e)
    if hypot(x - hx, y - hy) > 0.8 or not LOW <= s <= HIGH:
        return None
    return s, e

def route(job, e):
    p = solve(job.x, job.y, 0, e)
    way = [p]
    if p and job.glass:
        n = int(hypot(job.to_x - job.x, job.to_y - job.y) / 1.5) + 1
        for i in range(1, n + 1):
            p = solve(job.x + (job.to_x - job.x) * i / n, job.y + (job.to_y - job.y) * i / n, *p)
            way.append(p)
            if p is None:
                break
    return None if way[-1] is None else way

while is_open():
    wait()
    job = take()
    way = route(job, 1.5) or route(job, -1.5)
    if way:
        move(*way[0])
        grab(job)
        if job.glass:
            for p in way[1:]:
                move(*p)
            put(job)
    else:
        skip(job)
