# mean plus three deviations, window of 20
from collections import deque
from math import ceil, sqrt
peaks = {}
while is_open():
    for rep in reports():
        if not rep.killed:
            peaks.setdefault(rep.kind, deque(maxlen=20)).append(rep.peak)
    for job in waiting_jobs():
        limit = 100
        if job.kills:
            limit = 100
        elif len(peaks.get(job.kind, [])) >= 5:
            p = peaks[job.kind]
            m = sum(p) / len(p)
            sd = sqrt(sum((x - m) ** 2 for x in p) / len(p))
            limit = min(100, ceil(m + 3 * sd) + 1)
        if limit <= free():
            start(job, limit)
    wait()
