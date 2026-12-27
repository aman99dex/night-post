# whoever has had the least time goes first
from heapq import heappush, heappop
row = []
had = {}
while is_open():
    if not row:
        wait()
    for _ in range(waiting()):
        job = take()
        heappush(row, (had.get(job.id, 0), job.id, job))
    if not row:
        continue
    time, i, job = heappop(row)
    before = clock()
    end = work(job, 200)
    had[i] = time + clock() - before
    if end == 'more':
        heappush(row, (had[i], i, job))
