# Compares with the best score expected from that many lucky tries, plus the usual margin of 1.64.
import math
from collections import defaultdict

def above(x):
    t = 1 / (1 + 0.2316419 * abs(x))
    p = math.exp(-x * x / 2) / math.sqrt(2 * math.pi) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
    return p if x >= 0 else 1 - p

def point(share):
    # the score that only this share of lucky ones beats
    lo, hi = -9.0, 9.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if above(mid) > share:
            lo = mid
        else:
            hi = mid
    return lo

def bar(tries):
    if tries < 2:
        return 1.64
    g = 0.5772
    return (1 - g) * point(1 / tries) + g * point(1 / tries / math.e) + 1.64

def trust(system):
    pots = defaultdict(float)
    for t in system.trades:
        if system.tried is None and t.day < system.chosen:
            continue
        m = system.book(t.shop, t.day + 1)
        if m is None:
            m = system.old_book(t.shop, t.day + 1)
        pots[t.day] += t.side * m - FEE
    xs = list(pots.values())
    n = len(xs)
    mean = sum(xs) / n
    var = sum((x - mean) ** 2 for x in xs) / (n - 1)
    return mean / math.sqrt(var / n) > bar(system.tried or 1)
