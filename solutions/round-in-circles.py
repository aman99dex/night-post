def most(crumbs, flaps):
    n = len(crumbs)
    ways = [[] for _ in range(n)]
    back = [[] for _ in range(n)]
    for a, b in flaps:
        ways[a].append(b)
        back[b].append(a)

    seen = set()
    done = []

    def out(room):
        seen.add(room)
        for r in ways[room]:
            if r not in seen:
                out(r)
        done.append(room)

    for room in range(n):
        if room not in seen:
            out(room)

    group = {}
    best = []
    for first in reversed(done):
        if first in group:
            continue
        g = len(best)
        group[first] = g
        heap = [first]
        total = above = 0
        while heap:
            room = heap.pop()
            total += crumbs[room]
            for r in back[room]:
                if r not in group:
                    group[r] = g
                    heap.append(r)
                elif group[r] != g:
                    above = max(above, best[group[r]])
        best.append(total + above)
    return max(best)


while is_open():
    wait()
    floor = take()
    answer(floor, most(floor.crumbs, floor.flaps))
