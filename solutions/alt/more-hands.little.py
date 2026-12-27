# peak of the last ten minutes, drain the backlog within WAIT
from math import ceil
from collections import deque
seen = deque(maxlen=10)
while is_open():
    now = minute()
    seen.append(now.arrived / PER / 0.85)
    want(min(MOST, max(1, ceil(max(seen) + now.waiting / PER / WAIT))))
