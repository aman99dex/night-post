# three rows, an allowance of time in each, and every so often everyone goes back to the top
from collections import deque

ALLOW = [200, 1000, 10 ** 9]
TURN = [200, 500, 1000]
LIFT = 40000

class Task:
    def __init__(self, job):
        self.job = job
        self.level = 0
        self.used = 0

rows = [deque(), deque(), deque()]
tasks = {}
lifted = clock()

def lift_everyone():
    for q in rows[1:]:
        while q:
            rows[0].append(q.popleft())
    for t in tasks.values():
        t.level = t.used = 0

while is_open():
    if not any(rows):
        wait()
    for _ in range(waiting()):
        job = take()
        t = tasks.setdefault(job, Task(job))
        rows[t.level].append(t)
    if clock() - lifted > LIFT:
        lift_everyone()
        lifted = clock()
    t = next((q.popleft() for q in rows if q), None)
    if t is None:
        continue
    start = clock()
    end = work(t.job, min(TURN[t.level], ALLOW[t.level] - t.used))
    t.used += clock() - start
    if end == 'done':
        del tasks[t.job]
        continue
    if t.used >= ALLOW[t.level]:
        t.level = min(2, t.level + 1)
        t.used = 0
    if end == 'more':
        rows[t.level].append(t)
