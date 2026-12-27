import heapq
from collections import deque
INF = float('inf')
graph = [roads_from(j) for j in range(JUNCTIONS)]

def water_times(leaks_now):
    # multi-source search with different start ticks, as a heap
    wet = [INF] * JUNCTIONS
    heap = [(t, j) for j, t in leaks_now]
    heapq.heapify(heap)
    while heap:
        t, j = heapq.heappop(heap)
        if t >= wet[j]:
            continue
        wet[j] = t
        for n, _ in graph[j]:
            if t + TIDE < wet[n]:
                heapq.heappush(heap, (t + TIDE, n))
    return wet

def dijkstra(wet):
    start = clock() + 400
    dist = {0: start}
    prev = {}
    heap = [(start, 0)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            nd = d + w
            if nd < wet[v] and nd < dist.get(v, INF):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(heap, (nd, v))
    return start, dist, prev

# urgency is the slack of the arrival: water at the door minus arrival. Every route is walked on paper before it is sent.
def route_to(goal, prev):
    path = [goal]
    while path[-1] != 0:
        path.append(prev[path[-1]])
    return path[::-1]

def works(path, start, dist, wet):
    late = clock() + 400 - start
    return all(j == 0 or dist[j] + late < wet[j] for j in path)

wet = None
known = 0
piles = {}   # junction -> letters
while is_open():
    if not piles:
        wait()
    now_leaks = leaks()
    if len(now_leaks) != known:
        known = len(now_leaks)
        wet = water_times(now_leaks)
        start, dist, prev = dijkstra(wet)
    while waiting():
        l = take()
        piles.setdefault(l.to, []).append(l)
    to = min(piles, key=lambda j: wet[j] - dist[j] if j in dist else INF)
    letter = piles[to].pop()
    if not piles[to]:
        del piles[to]
    if to in dist and not works(route_to(to, prev), start, dist, wet):
        start, dist, prev = dijkstra(wet)
    if to in dist:
        send(letter, route_to(to, prev))
    else:
        keep(letter)
