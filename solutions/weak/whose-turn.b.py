# everyone gets the same very short turn
from collections import deque
row = deque()
while is_open():
    if not row:
        wait()
    for _ in range(waiting()):
        row.append(take())
    job = row.popleft()
    if work(job, 40) == 'more':
        row.append(job)
