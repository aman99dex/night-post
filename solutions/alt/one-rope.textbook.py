# Kruskal with a union-find class: recursive find, union by rank, all lines looked at.
class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.rank = [0] * n

    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, x, y):
        rx, ry = self.find(x), self.find(y)
        if rx == ry:
            return False
        if self.rank[rx] < self.rank[ry]:
            rx, ry = ry, rx
        self.parent[ry] = rx
        if self.rank[rx] == self.rank[ry]:
            self.rank[rx] += 1
        return True

while is_open():
    wait()
    letter = take()
    uf = UnionFind(letter.huts)
    for length, a, b in sorted(letter.lines, key=lambda line: line[0]):
        if uf.union(a, b):
            tie(letter, a, b)
    light(letter)
