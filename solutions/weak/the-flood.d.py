# reads the leaks once, at the start of the night
from heapq import heappush, heappop
from collections import deque

FAR = 10 ** 9
roads = [roads_from(j) for j in range(JUNCTIONS)]
wet = [FAR] * JUNCTIONS
seen = 0
pile = []

def spread(start, tick):
    # the water walks outward from a leak, one road per TIDE
    if tick >= wet[start]:
        return
    wet[start] = tick
    todo = deque([start])
    while todo:
        j = todo.popleft()
        t = wet[j] + TIDE
        for n, _ in roads[j]:
            if t < wet[n]:
                wet[n] = t
                todo.append(n)

def survey():
    # the fastest dry way to every junction for a courier who leaves now
    now = clock()
    came, last = {}, {}
    heap = [(now, 0, 0, FAR)]
    while heap:
        t, j, back, leave = heappop(heap)
        if j in came:
            continue
        came[j] = back
        last[j] = leave   # the last tick this way still works
        for n, d in roads[j]:
            if n not in came and t + d < wet[n]:
                heappush(heap, (t + d, n, j, min(leave, now + wet[n] - (t + d))))
    return came, last

while is_open():
    if not pile:
        wait()
    if not seen:
        news = leaks()
        for j, tick in news[seen:]:
            spread(j, tick)
        seen = len(news)
        came, last = survey()
        old, pile = pile, []
        for _, i, l in old:
            heappush(pile, (last.get(l.to, FAR), i, l))
    for _ in range(waiting()):
        l = take()
        heappush(pile, (last.get(l.to, FAR), l.id, l))
    letter = heappop(pile)[2]
    to = letter.to
    while to in came and last[to] < clock() + 400:
        came, last = survey()
    if to not in came:
        keep(letter)
        continue
    route = [to]
    while to:
        to = came[to]
        route.append(to)
    send(letter, route[::-1])
