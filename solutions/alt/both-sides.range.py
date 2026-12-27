# Uses high and low of the last beats instead of an average, and a softer lean.
from collections import deque
seen = deque(maxlen=8)

def quote(market):
    if market.beat == 0:
        seen.clear()
    seen.append(market.seen)
    half = 3 + (max(seen) - min(seen)) // 2
    middle = market.seen - market.position
    return middle - half, middle + half
