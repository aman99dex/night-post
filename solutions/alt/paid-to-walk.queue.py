# Only landings whose price fell are looked at again. A way with n roads must hold a loop.
from collections import deque

while is_open():
    wait()
    letter = take()
    n = letter.landings
    out = [[] for _ in range(n)]
    for a, b, toll in letter.roads:
        out[a].append((b, toll))
    cost = {letter.start: 0}
    hops = {letter.start: 0}
    prev = {}
    queue = deque([letter.start])
    queued = {letter.start}
    inside = None
    while queue and inside is None:
        a = queue.popleft()
        queued.discard(a)
        for b, toll in out[a]:
            if b not in cost or cost[a] + toll < cost[b]:
                cost[b] = cost[a] + toll
                prev[b] = a
                hops[b] = hops[a] + 1
                if hops[b] >= n:
                    inside = b
                    break
                if b not in queued:
                    queued.add(b)
                    queue.append(b)
    if inside is not None:
        for _ in range(n):
            inside = prev[inside]
        loop, x = [inside], prev[inside]
        while x != inside:
            loop.append(x)
            x = prev[x]
        brick(letter, loop[::-1])
    else:
        path = [letter.goal]
        while path[-1] != letter.start:
            path.append(prev[path[-1]])
        send(letter, path[::-1])
