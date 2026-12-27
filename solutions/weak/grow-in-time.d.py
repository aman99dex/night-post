# reacts strongly, and comes down slowly
from math import ceil
from collections import deque
last = deque(maxlen=10)
while is_open():
    now = minute()
    last.append(now.asks + now.waiting)
    fly(ceil(max(last) * 1.3 / EACH) + 2)
