# Two rooms are one group if each can reach the other. Asks that for every room, one after another.
def reach(ways, start):
    seen = {start}
    heap = [start]
    while heap:
        for r in ways[heap.pop()]:
            if r not in seen:
                seen.add(r)
                heap.append(r)
    return seen


while is_open():
    wait()
    floor = take()
    crumbs = floor.crumbs
    n = len(crumbs)
    ways = [[] for _ in crumbs]
    for a, b in floor.flaps:
        ways[a].append(b)
    can = [reach(ways, room) for room in range(n)]
    best = {}

    def walk(room):
        if room not in best:
            group = [r for r in can[room] if room in can[r]]
            below = [walk(r) for g in group for r in ways[g] if room not in can[r]]
            total = sum(crumbs[r] for r in group) + max(below, default=0)
            for r in group:
                best[r] = total
        return best[room]

    answer(floor, max(walk(r) for r in range(n)))
