# Starts them all, then serves the clocks in the order they came, resting for each one in turn.
from collections import deque
jobs = deque()
results = {}
def go_on(job, value=None, error=None):
    try:
        kind, what = job.work.throw(error) if error else job.work.send(value)
    except StopIteration as end:
        results[job.id] = end.value
        finish(job, end.value)
        return
    except ValueError:
        scrap(job)
        return
    if kind == 'pause':
        what = clock() + what
    elif kind == 'part':
        what = order(what)
    jobs.append((job, kind, what))
while is_open():
    for _ in range(waiting()):
        go_on(take())
    if not jobs:
        wait()
        continue
    job, kind, what = jobs.popleft()
    if kind == 'pause':
        while what > clock():
            rest(what - clock())
            if waiting():
                go_on(take())
        go_on(job)
    elif kind == 'part':
        try:
            part = collect(what)
        except TimeoutError as broken:
            go_on(job, error=broken)
        else:
            go_on(job, part)
    elif what in results:
        go_on(job, results[what])
    else:
        jobs.append((job, kind, what))
