class Wall:
    def __init__(self):
        self.p = [0]
        self.where = {0: 0}
    def grow(self):
        for x in TALLY[len(self.p) - 1:]:
            self.p.append(self.p[-1] + x)
            self.where[self.p[-1]] = len(self.p) - 1
    def between(self, a, b):
        return self.p[b + 1] - self.p[a]
    def opened(self, last, count):
        return self.where[self.p[last + 1] - count]
wall = Wall()
while is_open():
    wait()
    q = take()
    wall.grow()
    if q.kind == "total":
        answer(q, wall.between(q.first, q.last))
    else:
        answer(q, wall.opened(q.last, q.count))
