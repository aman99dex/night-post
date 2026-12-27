# p95 of the last 20 peaks, plus 15 percent, as the vertical pod autoscaler does
from collections import deque
from math import ceil
peaks = {}
def p95(xs):
    s = sorted(xs)
    return s[min(len(s) - 1, int(0.95 * len(s)))]
while is_open():
    for rep in reports():
        if not rep.killed:
            peaks.setdefault(rep.kind, deque(maxlen=20)).append(rep.peak)
    for job in sorted(waiting_jobs(), key=lambda j: j.due):
        if job.kills:
            limit = min(100, job.limit * 2)
        elif len(peaks.get(job.kind, [])) >= 3:
            limit = min(100, ceil(p95(peaks[job.kind]) * 1.15))
        else:
            limit = 100
        if limit <= free():
            start(job, limit)
    wait()
