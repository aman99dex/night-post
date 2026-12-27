# Depth first, with a matrix, as many people write it from memory.
while is_open():
    wait()
    letter = take()
    n = letter.sea + 1
    cap = [[0] * n for _ in range(n)]
    near = [[] for _ in range(n)]
    for a, b, width in letter.pipes:
        cap[a][b] += width
        near[a].append(b)
        near[b].append(a)

    def dfs(u, limit, seen, way):
        if u == letter.sea:
            return limit
        seen.add(u)
        for v in near[u]:
            if v not in seen and cap[u][v] > 0:
                way.append(v)
                got = dfs(v, min(limit, cap[u][v]), seen, way)
                if got:
                    return got
                way.pop()
        return 0

    while True:
        seen, way = set(), [0]
        got = dfs(0, 10**9, seen, way)
        if not got:
            break
        push(letter, way, got)
        for a, b in zip(way, way[1:]):
            cap[a][b] -= got
            cap[b][a] += got
    prove(letter, seen)
