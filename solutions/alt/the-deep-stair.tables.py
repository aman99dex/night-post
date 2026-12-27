# Another right way for every door: logs, swaps of keepers, tours, tables from small to big.
from math import log

def richer(letter):
    n = letter.n
    toll = [(a, b, -log(get / give)) for a, b, give, get in letter.data]
    dist = [0.0] * n
    for _ in range(n - 1):
        for a, b, t in toll:
            if dist[a] + t < dist[b]:
                dist[b] = dist[a] + t
    return any(dist[a] + t < dist[b] - 1e-9 for a, b, t in toll)

def keepers(letter):
    n = letter.n
    keys = [[] for _ in range(n)]
    for k, d in letter.data:
        keys[k].append(d)
    who = [None] * n
    def ask(k, seen):
        for d in keys[k]:
            if d not in seen:
                seen.add(d)
                if who[d] is None or ask(who[d], seen):
                    who[d] = k
                    return True
        return False
    return sum(ask(k, set()) for k in range(n))

def passages(letter):
    n = letter.n
    cap = [[0] * n for _ in range(n)]
    for a, b in letter.data:
        cap[a][b] += 1
        cap[b][a] += 1
    def push(x, seen):
        if x == n - 1:
            return True
        seen.add(x)
        for y in range(n):
            if cap[x][y] and y not in seen and push(y, seen):
                cap[x][y] -= 1
                cap[y][x] += 1
                return True
        return False
    count = 0
    while push(0, set()):
        count += 1
    return count

def between(letter):
    n = letter.n
    LOG = 11
    up = [[0] * LOG for _ in range(n)]
    depth = [0] * n
    for x in range(1, n):
        up[x][0] = letter.data[x]
        depth[x] = depth[letter.data[x]] + 1
        for k in range(1, LOG):
            up[x][k] = up[up[x][k - 1]][k - 1]
    def meet(a, b):
        if depth[a] < depth[b]:
            a, b = b, a
        for k in reversed(range(LOG)):
            if depth[a] - (1 << k) >= depth[b]:
                a = up[a][k]
        if a == b:
            return a
        for k in reversed(range(LOG)):
            if up[a][k] != up[b][k]:
                a, b = up[a][k], up[b][k]
        return up[a][0]
    return sum(depth[a] + depth[b] - 2 * depth[meet(a, b)] for a, b in letter.pairs)

def secret(letter):
    n = letter.n
    tells = [[] for _ in range(n)]
    for a, b in letter.data:
        tells[a].append(b)
    reach = []
    for x in range(n):
        seen, stack = {x}, [x]
        while stack:
            for y in tells[stack.pop()]:
                if y not in seen:
                    seen.add(y)
                    stack.append(y)
        reach.append(seen)
    left, count = set(range(n)), 0
    for x in sorted(range(n), key=lambda x: -len(reach[x])):
        if x in left:
            count += 1
            left -= reach[x]
    return count

def brush(letter):
    n, soap = letter.n, letter.data
    INF = float('inf')
    best = [[INF] * n for _ in range(1 << n)]
    for i in range(n):
        best[1 << i][i] = 0
    for used in range(1 << n):
        for last in range(n):
            if best[used][last] == INF:
                continue
            for c in range(n):
                if used & 1 << c:
                    continue
                price = best[used][last] + soap[last][c]
                if price < best[used | 1 << c][c]:
                    best[used | 1 << c][c] = price
    return min(best[-1])

def coal(letter):
    n, a = letter.n, letter.data
    best = [[0] * n for _ in range(n)]
    for length in range(2, n + 1):
        for i in range(n - length + 1):
            j = i + length - 1
            best[i][j] = min(best[i][k] + best[k + 1][j] for k in range(i, j)) + sum(a[i:j + 1])
    return best[0][n - 1]

DOORS = [None, richer, keepers, passages, between, secret, brush, coal]
while is_open():
    wait()
    letter = take()
    answer(letter, DOORS[letter.door](letter))
