# The version from the books: V - 1 full rounds, no early stop, then one more round to look for a loop.
def solve(n, roads, start):
    dist = [float('inf')] * n
    parent = [None] * n
    dist[start] = 0
    for _ in range(n - 1):
        for u, v, w in roads:
            if dist[u] != float('inf') and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                parent[v] = u
    for u, v, w in roads:
        if dist[u] != float('inf') and dist[u] + w < dist[v]:
            parent[v] = u
            x = v
            for _ in range(n):
                x = parent[x]
            loop = [x]
            y = parent[x]
            while y != x:
                loop.append(y)
                y = parent[y]
            loop.append(x)
            loop.reverse()
            return parent, loop
    return parent, None

while is_open():
    wait()
    letter = take()
    parent, loop = solve(letter.landings, letter.roads, letter.start)
    if loop:
        brick(letter, loop)
    else:
        path = []
        x = letter.goal
        while x is not None:
            path.append(x)
            x = parent[x]
        path.reverse()
        send(letter, path)
