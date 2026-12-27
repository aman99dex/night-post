# think in letters: how much of LIMIT is already gone, and is it still going on
from collections import deque
q = deque(maxlen=48)
while is_open():
    now = reading()
    q.append((now.sent, now.lost))
    xs = list(q)
    usual = sum(s for s, l in xs) * 0.006
    gone = sum(l for s, l in xs) - usual
    recent = xs[-4:]
    still = sum(l for s, l in recent) > 0.04 * sum(s for s, l in recent)
    if gone > LIMIT * 0.2 and still:
        ring()
