# The chance of such a score by luck alone, times the number of tries, must stay under five in a hundred.
import math
from itertools import groupby

def chance(z):
    # upper tail of the bell curve, by adding up thin slices
    if z <= 0:
        return 1.0
    step = 0.01
    return sum(math.exp(-(z + (i + 0.5) * step) ** 2 / 2) for i in range(600)) * step / math.sqrt(2 * math.pi)

def move(system, shop, day):
    m = system.book(shop, day)
    return m if m is not None else system.old_book(shop, day)

def trust(system):
    trades = system.trades
    tries = system.tried
    if tries is None:
        trades = [t for t in trades if t.day >= system.chosen]
        tries = 1
    xs = []
    for _, group in groupby(sorted(trades, key=lambda t: t.day), key=lambda t: t.day):
        g = [t.side * move(system, t.shop, t.day + 1) - FEE for t in group]
        xs.append(sum(g) / len(g))
    mean = sum(xs) / len(xs)
    error = math.sqrt(sum((x - mean) ** 2 for x in xs) / len(xs) / (len(xs) - 1))
    return chance(mean / error) * tries < 0.05
