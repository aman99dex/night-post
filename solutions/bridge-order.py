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

def in_a_circle():
    # everything left waits for something, so this walk must come back to a bridge it has passed
    b = next(b for b in range(BRIDGES) if count[b] > 0)
    passed = set()
    while b not in passed:
        passed.add(b)
        b = next(n for n in notes[b] if not is_way[n])
    return b

while is_open():
    while ready and crews() > 0:
        build(ready.popleft())
    b = next_done()
    if b is None:
        b = in_a_circle()
        ferry(b)
    way_is_open(b)
