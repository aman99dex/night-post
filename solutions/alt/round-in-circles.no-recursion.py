# Finds the groups, builds the small map of groups, and goes through it in order.
from collections import defaultdict, deque


def most(crumbs, flaps):
    n = len(crumbs)
    ways, back = defaultdict(list), defaultdict(list)
    for a, b in flaps:
        ways[a].append(b)
        back[b].append(a)
    seen = [False] * n
    done = []
    for start in range(n):
        if seen[start]:
            continue
        seen[start] = True
        heap = [(start, iter(ways[start]))]
        while heap:
            room, rest = heap[-1]
            for r in rest:
                if not seen[r]:
                    seen[r] = True
                    heap.append((r, iter(ways[r])))
                    break
            else:
                heap.pop()
                done.append(room)
    group = [-1] * n
    count = 0
    for start in reversed(done):
        if group[start] >= 0:
            continue
        group[start] = count
        heap = [start]
        while heap:
            for r in back[heap.pop()]:
                if group[r] < 0:
                    group[r] = count
                    heap.append(r)
        count += 1
    total = [0] * count
    for room in range(n):
        total[group[room]] += crumbs[room]
    below = defaultdict(set)
    for a, b in flaps:
        if group[a] != group[b]:
            below[group[a]].add(group[b])
    wait_for = [0] * count
    for g in below:
        for h in below[g]:
            wait_for[h] += 1
    best = total[:]
    ready = deque(g for g in range(count) if wait_for[g] == 0)
    while ready:
        g = ready.popleft()
        for h in below[g]:
            best[h] = max(best[h], best[g] + total[h])
            wait_for[h] -= 1
            if wait_for[h] == 0:
                ready.append(h)
    return max(best)


while is_open():
    wait()
    floor = take()
    answer(floor, most(floor.crumbs, floor.flaps))
