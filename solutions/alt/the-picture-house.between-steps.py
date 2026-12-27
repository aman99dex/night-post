# Draws every spark a little further on, for the part of a step that is left.
from bisect import bisect_left

class Spark:
    def __init__(self, x, high, side, up, plate):
        self.x, self.high, self.side, self.up = x, high, side, up
        self.plate = plate
        self.age = 0

def move(spark):
    spark.age += 1
    spark.up -= PULL
    spark.x += spark.side
    spark.high += spark.up
    if spark.high < 0:
        spark.high = -spark.high
        spark.up = -spark.up * 0.8

# before anybody watches: sort the harbour once, and cut a pile of plates
row = sorted(THINGS, key=lambda t: t.x)
places = [t.x for t in row]
reach = max(t.far + t.wide for t in THINGS)
plates = [cut() for _ in range(250)]
sparks = []
rest = 0

def detail(thing):
    size = thing.tall * 30 / thing.far
    return FINE if size > 8 else PLAIN if size > 3 else ROUGH

def show(ms, eye, born):
    global sparks, rest
    # the sparks: always whole steps of the same length
    for x, high, side, up in born:
        sparks.append(Spark(x, high, side, up, plates.pop() if plates else cut()))
    rest += ms
    steps, rest = rest // STEP, rest % STEP
    alive = []
    for spark in sparks:
        for _ in range(steps):
            move(spark)
        if spark.age < LIFE:
            alive.append(spark)
        else:
            plates.append(spark.plate)      # use it again later
    sparks = alive
    # the things: only what is in sight, far ones first, no finer than needed
    seen = [t for t in row[bisect_left(places, eye - reach):bisect_left(places, eye + reach)]
            if abs(t.x - eye) < t.far + t.wide]
    for thing in sorted(seen, key=lambda t: -t.far):
        draw(thing, detail(thing))
    for spark in sparks:
        glow(spark.plate, spark.x + spark.side * rest / STEP, spark.high + spark.up * rest / STEP)
