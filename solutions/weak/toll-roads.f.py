# Always takes the cheapest single road next, not the cheapest way so far.
from heapq import heappush, heappop

def learn_all():
    came_from = {}
    done = set()
    heap = [(0, OFFICE, None)]
    while heap:
        cost, here, before = heappop(heap)
        if here in done:
            continue
        done.add(here)
        came_from[here] = before
        for road in roads(here):
            if road.to not in done:
                heappush(heap, (road.toll, road.to, here))
    return came_from

seen = 0
while is_open():
    wait()
    letter = take()
    n = notice()
    if n != seen:
        came_from = learn_all()
        seen = n
    path = []
    here = letter.to
    while here is not None:
        path.append(here)
        here = came_from[here]
    path.reverse()
    send(letter, path)
