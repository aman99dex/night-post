# Only looks at the queue.
from math import ceil
while is_open():
    now = minute()
    n = now.ready + now.warming
    if now.waiting > 50:
        want(min(MOST, n + 5))
    elif now.busy < 50:
        want(max(1, n - 1))
