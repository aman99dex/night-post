# a short turn for whoever comes through the door, and nobody is forgotten
from collections import deque

SHORT = 200
SLICE = 500
TOO_LONG = 45000

fresh = deque()
long = deque()

while is_open():
    if not fresh and not long:
        wait()
    for _ in range(waiting()):
        fresh.append(take())
    if long and clock() - long[0][0] > TOO_LONG:
        job, ticks = long.popleft()[1], SHORT
    elif fresh:
        job, ticks = fresh.popleft(), SHORT
    elif long:
        job, ticks = long.popleft()[1], SLICE
    else:
        continue
    if work(job, ticks) == 'more':
        long.append((clock(), job))
