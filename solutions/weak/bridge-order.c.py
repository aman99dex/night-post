# Counts and queue are right, and then waits for news that never comes.
from collections import deque
notes = [needs(b) for b in range(BRIDGES)]
count = [len(n) for n in notes]
waiting_for = [[] for _ in range(BRIDGES)]
for b in range(BRIDGES):
    for n in notes[b]:
        waiting_for[n].append(b)
ready = deque(b for b in range(BRIDGES) if count[b] == 0)
is_way = [False] * BRIDGES   # finished, or has a ferry

def way_is_open(b):
    if is_way[b]:
        return
    is_way[b] = True
    for other in waiting_for[b]:
        count[other] -= 1
        if count[other] == 0:
            ready.append(other)

while is_open():
    while ready and crews() > 0:
        build(ready.popleft())
    b = next_done()
    if b is None:
        continue
    way_is_open(b)
