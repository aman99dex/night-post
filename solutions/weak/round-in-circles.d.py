# Finds the groups, and then always goes on to the richest group below.
def most(crumbs, flaps):
    n = len(crumbs)
    ways = [[] for _ in range(n)]
    back = [[] for _ in range(n)]
    for a, b in flaps:
        ways[a].append(b)
        back[b].append(a)
    seen, done = set(), []

    def out(room):
        seen.add(room)
        for r in ways[room]:
            if r not in seen:
                out(r)
        done.append(room)

    for room in range(n):
        if room not in seen:
            out(room)
    group, total, below = {}, [], []
    for first in reversed(done):
        if first in group:
            continue
        g = len(total)
        total.append(0)
        below.append(set())
        group[first] = g
        heap = [first]
        while heap:
            room = heap.pop()
            total[g] += crumbs[room]
            for r in back[room]:
                if r not in group:
                    group[r] = g
                    heap.append(r)
                elif group[r] != g:
                    below[group[r]].add(g)
    best = 0
    for g in range(len(total)):
        found = total[g]
        while below[g]:
            g = max(below[g], key=lambda x: total[x])
            found += total[g]
        best = max(best, found)
    return best


while is_open():
    wait()
    floor = take()
    answer(floor, most(floor.crumbs, floor.flaps))
