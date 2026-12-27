# Never rests: walks past every open clock again and again and asks "are you ready yet?"
from collections import deque
jobs = deque()       # [job, kind, what]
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
    if waiting():
        go_on(take())
    if jobs:
        job, kind, what = jobs.popleft()
        if kind == 'pause' and what <= clock():
            go_on(job)
        elif kind == 'part' and what.ready <= clock():
            try:
                part = collect(what)
            except TimeoutError as broken:
                go_on(job, error=broken)
            else:
                go_on(job, part)
        elif kind == 'job' and what in results:
            go_on(job, results[what])
        else:
            jobs.append((job, kind, what))
    else:
        wait()
