# Forgets that a cut-out has a width.
from bisect import bisect_left
class Spark:
    def __init__(self, x, high, side, up):
        self.x, self.high, self.side, self.up = x, high, side, up
        self.age = 0
        self.plate = free.pop() if free else cut()
order = sorted(THINGS, key=lambda t: t.x)
reach = max(t.far + t.wide / 2 for t in order)
xs = [t.x for t in order]
free = [cut() for _ in range(250)]
sparks = []
left = 0
def move(spark):
    spark.age += 1
    spark.up -= PULL
    spark.x += spark.side
    spark.high += spark.up
    if spark.high < 0:
        spark.high = -spark.high
        spark.up = -spark.up * 0.8
def show(ms, eye, born):
    global sparks, left
    for b in born:
        sparks.append(Spark(*b))
    left += ms
    while left >= STEP:
        left -= STEP
        for s in sparks:
            if s.age < LIFE:
                move(s)
    alive = []
    for s in sparks:
        if s.age < LIFE:
            alive.append(s)
        else:
            free.append(s.plate)
    sparks = alive
    seen = []
    i = bisect_left(xs, eye - reach)
    while i < len(order) and xs[i] <= eye + reach:
        t = order[i]
        if abs(t.x - eye) <= t.far:
            seen.append(t)
        i += 1
    for t in sorted(seen, key=lambda t: -t.far):
        h = t.tall * 30 / t.far
        draw(t, FINE if h > 8 else PLAIN if h > 3 else ROUGH)
    for s in sparks:
        glow(s.plate, s.x, s.high)
