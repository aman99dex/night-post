from collections import deque

class Flow:
    def __init__(self, n):
        self.g = [[] for _ in range(n)]

    def add(self, a, b, c):
        self.g[a].append([b, c, len(self.g[b])])
        self.g[b].append([a, 0, len(self.g[a]) - 1])

    def levels(self, s):
        level = [-1] * len(self.g)
        level[s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for v, c, _ in self.g[u]:
                if c > 0 and level[v] < 0:
                    level[v] = level[u] + 1
                    q.append(v)
        return level

    def send(self, u, t, f, level, it, way):
        if u == t:
            return f
        while it[u] < len(self.g[u]):
            e = self.g[u][it[u]]
            if e[1] > 0 and level[e[0]] == level[u] + 1:
                way.append(e[0])
                got = self.send(e[0], t, min(f, e[1]), level, it, way)
                if got:
                    e[1] -= got
                    self.g[e[0]][e[2]][1] += got
                    return got
                way.pop()
            it[u] += 1
        return 0

while is_open():
    wait()
    letter = take()
    flow = Flow(letter.sea + 1)
    for a, b, width in letter.pipes:
        flow.add(a, b, width)
    while True:
        level = flow.levels(0)
        if level[letter.sea] < 0:
            break
        it = [0] * len(level)
        while True:
            way = [0]
            got = flow.send(0, letter.sea, 10**9, level, it, way)
            if not got:
                break
            push(letter, way, got)
    prove(letter, [i for i, x in enumerate(level) if x >= 0])
