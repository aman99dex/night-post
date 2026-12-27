# keeps no list of finished bridges: a count is enough, and a ferry is remembered in a set
from collections import deque
count, waiting_for, notes = {}, {}, {}
for b in range(BRIDGES):
    waiting_for[b] = []
ready = deque()
for b in range(BRIDGES):
    notes[b] = needs(b)
    count[b] = len(notes[b])
    for n in notes[b]:
        waiting_for[n].append(b)
    if count[b] == 0:
        ready.append(b)
ferried = set()
finished = set()
while is_open():
    if ready and crews() > 0:
        build(ready.popleft())
        continue
    b = next_done()
    if b is None:
        b = [x for x in range(BRIDGES) if x not in finished][0]
        seen = []
        while b not in seen:
            seen.append(b)
            for n in notes[b]:
                if n not in finished and n not in ferried:
                    b = n
                    break
        ferry(b)
        ferried.add(b)
    else:
        finished.add(b)
        if b in ferried:
            continue
    for other in waiting_for[b]:
        count[other] -= 1
        if count[other] == 0:
            ready.append(other)
