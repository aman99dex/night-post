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

# urgency is simply the tick the water reaches the junction. A new plan every few letters.
wet = None
known = 0
heap = []
age = 0
while is_open():
    if not heap:
        wait()
    now_leaks = leaks()
    if len(now_leaks) != known:
        known = len(now_leaks)
        wet = water_times(now_leaks)
        heap = [(wet[l.to], l.id, l) for _, _, l in heap]
        heapq.heapify(heap)
        age = 0
    for _ in range(waiting()):
        l = take()
        heapq.heappush(heap, (wet[l.to], l.id, l))
    if age <= 0:
        start, dist, prev = dijkstra(wet)
        age = 15
    age -= 1
    _, _, letter = heapq.heappop(heap)
    to = letter.to
    path = [to]
    while path[-1] != 0 and path[-1] in prev:
        path.append(prev[path[-1]])
    late = clock() + 400 - start
    if to not in dist:
        keep(letter)
        continue
    if any(j and dist[j] + late >= wet[j] for j in path):
        start, dist, prev = dijkstra(wet)
        if to not in dist:
            keep(letter)
            continue
        path = [to]
        while path[-1] != 0:
            path.append(prev[path[-1]])
    send(letter, path[::-1])
