from math import ceil
from collections import deque
recent = deque(maxlen=9)
while is_open():
    now = minute()
    need = now.arrived * 1.15 / PER + now.waiting / (PER * 5)
    recent.append(need)
    want(max(1, min(MOST, ceil(max(recent)))))
