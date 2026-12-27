# dist dict and stale check, as in most books
import heapq
def dijkstra(start):
    dist = {start: 0}
    prev = {}
    heap = [(0, start)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for road in roads(u):
            nd = d + road.toll
            if nd < dist.get(road.to, float('inf')):
                dist[road.to] = nd
                prev[road.to] = u
                heapq.heappush(heap, (nd, road.to))
    return prev
version = None
while is_open():
    wait()
    letter = take()
    if notice() != version:
        version = notice()
        prev = dijkstra(OFFICE)
    path = [letter.to]
    while path[-1] != OFFICE:
        path.append(prev[path[-1]])
    send(letter, path[::-1])
