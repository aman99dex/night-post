# small ones first, long ones when there is time
from collections import deque

SHORT = 200       # enough to finish any small job
SLICE = 500      # a turn for a long job on a quiet night
TOO_LONG = 10 ** 9  # nobody is ever lifted

had = {}         # job -> the ticks it has had so far, over all its visits
fresh = deque()  # may still be small
long = deque()   # (tick of the last turn, job), so the front has waited longest

while is_open():
    if not fresh and not long:
        wait()
    for _ in range(waiting()):
        job = take()
        if had.get(job, 0) < SHORT:
            fresh.append(job)
        else:
            long.append((clock(), job))    # walked out and came in again
    if long and clock() - long[0][0] > TOO_LONG:
        job, ticks = long.popleft()[1], SHORT
    elif fresh:
        job = fresh.popleft()
        ticks = SHORT - had.get(job, 0)
    elif long:
        job, ticks = long.popleft()[1], SLICE
    else:
        continue
    before = clock()
    if work(job, ticks) == 'more':
        long.append((clock(), job))
    had[job] = had.get(job, 0) + clock() - before
