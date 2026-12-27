# Counts everything that a mouse can reach. But what lies left and right of a fork?
while is_open():
    wait()
    floor = take()
    crumbs = floor.crumbs
    ways = [[] for _ in crumbs]
    for a, b in floor.flaps:
        ways[a].append(b)
    best = 0
    for start in range(len(crumbs)):
        seen = {start}
        heap = [start]
        while heap:
            for r in ways[heap.pop()]:
                if r not in seen:
                    seen.add(r)
                    heap.append(r)
        best = max(best, sum(crumbs[r] for r in seen))
    answer(floor, best)
