# Learns the normal difference and how much it swings. One piece of A against one piece of B.
from collections import deque
def mean(v):
    return sum(v) / len(v)

def pstdev(v):
    m = mean(v)
    return (sum((x - m) ** 2 for x in v) / len(v)) ** 0.5

last = {}
while is_open():
    for pair in next_minute():
        if pair.name not in last:
            last[pair.name] = deque([a - b for a, b in history(pair)[-120:]], maxlen=120)
        gaps = last[pair.name]
        gap = pair.a - pair.b
        z = (gap - mean(gaps)) / max(1, pstdev(gaps))
        gaps.append(gap)
        if abs(z) > 4:
            hold(pair, 0, 0)
        elif z > 1.8:
            hold(pair, -100, 100)
        elif z < -1.8:
            hold(pair, 100, -100)
        elif pair.held_a * z > 0:
            hold(pair, 0, 0)
