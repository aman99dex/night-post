# the 1959 version: scans for the cheapest open village, no heap
def dijkstra():
    dist = {OFFICE: 0}
    prev = {}
    todo = {OFFICE}
    done = set()
    while todo:
        here = min(todo, key=lambda v: dist[v])
        todo.remove(here)
        done.add(here)
        for road in roads(here):
            if road.to in done:
                continue
            nd = dist[here] + road.toll
            if road.to not in dist or nd < dist[road.to]:
                dist[road.to] = nd
                prev[road.to] = here
                todo.add(road.to)
    return prev
seen = 0
while is_open():
    wait()
    letter = take()
    if notice() != seen:
        seen = notice()
        prev = dijkstra()
    path = [letter.to]
    while path[-1] != OFFICE:
        path.append(prev[path[-1]])
    path.reverse()
    send(letter, path)
