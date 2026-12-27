# workbook: 14.4x over 1h and 5m, 6x over 6h and 30m, budget one percent, with a floor on traffic
from collections import deque
q = deque(maxlen=72)
def rate(n):
    xs = list(q)[-n:]
    s = sum(x[0] for x in xs)
    l = sum(x[1] for x in xs)
    return (l / s if s else 0), l
while is_open():
    now = reading()
    q.append((now.sent, now.lost))
    a, la = rate(12)
    b, _ = rate(1)
    c, lc = rate(72)
    d, _ = rate(6)
    if a > 0.144 and b > 0.144 and la >= 50:
        ring()
    elif c > 0.05 and d > 0.05 and lc >= 50:
        ring()
