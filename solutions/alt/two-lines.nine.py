# nine beats, always, before the next try. Busy gauges go back in the row
from collections import deque

# after a restart every own line is down, and all those gauges would talk at once
for a in range(16):
    release(a)

def two(g):
    try:
        start()
    except OSError:
        for _ in range(9):
            pulse()
        stop()
        start()
    a = g.address << 1
    ok = write(a) and write(1)
    if ok:
        start()
        ok = write(a | 1)
    got = [read(i < 2) for i in range(3)] if ok else None
    stop()
    return got

def four(g):
    select(g.address)
    got = [swap(b) for b in (1, 0, 0, 0)][1:]
    release(g.address)
    return got

row = deque()
since = {}
while is_open():
    if not row:
        wait()
    while waiting():
        row.append(take())
    if not row:
        continue
    job = row.popleft()
    g = job.gauge
    try:
        got = two(g) if g.lines == 2 else four(g)
    except OSError:
        got = None
    if got and (got[0] + got[1]) & 255 == got[2]:
        since.pop(g.number, None)
        tell(job, got[0] << 8 | got[1])
    elif clock() - since.setdefault(g.number, clock()) > 5000:
        tell(job, None)
    else:
        row.append(job)
        pause(100)
