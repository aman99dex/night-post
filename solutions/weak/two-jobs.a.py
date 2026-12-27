# One loop, but it stands at the forge until each part is ready.
from heapq import heappush, heappop
from collections import deque

ready = deque()      # (job, value, error): can go on now
timers = []          # (tick, number, job, ticket): can go on later
results = {}         # job id -> what it ended with
waiting_for = {}     # job id -> the jobs that need its result
number = 0

def later(tick, job, ticket=None):
    global number
    number += 1
    heappush(timers, (tick, number, job, ticket))

def go_on(job, value, error):
    try:
        if error:
            kind, what = job.work.throw(error)
        else:
            kind, what = job.work.send(value)
    except StopIteration as end:
        results[job.id] = end.value
        for other in waiting_for.pop(job.id, []):
            ready.append((other, end.value, None))
        finish(job, end.value)
        return
    except ValueError:
        scrap(job)
        return
    if kind == 'pause':
        later(clock() + what, job)
    elif kind == 'part':
        try:
            ready.append((job, collect(order(what)), None))
        except TimeoutError as broken:
            ready.append((job, None, broken))
    elif what in results:
        ready.append((job, results[what], None))
    else:
        waiting_for.setdefault(what, []).append(job)

while is_open():
    for _ in range(waiting()):
        ready.append((take(), None, None))
    while timers and timers[0][0] <= clock():
        tick, n, job, ticket = heappop(timers)
        if ticket is None:
            ready.append((job, None, None))
        else:
            try:
                ready.append((job, collect(ticket), None))
            except TimeoutError as broken:
                ready.append((job, None, broken))
    if ready:
        go_on(*ready.popleft())
    elif timers:
        rest(timers[0][0] - clock())
    else:
        wait()
