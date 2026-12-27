# Cheapest village first, but a way is fixed as soon as it is found, not when its turn comes.
from heapq import heappush, heappop

def learn_all():
    came_from = {OFFICE: None}
    heap = [(0, OFFICE)]
    while heap:
        cost, here = heappop(heap)
        for road in roads(here):
            if road.to not in came_from:
                came_from[road.to] = here
                heappush(heap, (cost + road.toll, road.to))
    return came_from

seen = 0
while is_open():
    wait()
    letter = take()
    n = notice()
    if n != seen:
        came_from = learn_all()
        seen = n
    path = [letter.to]
    while path[-1] != OFFICE:
        path.append(came_from[path[-1]])
    path.reverse()
    send(letter, path)
