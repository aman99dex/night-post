# Trades every small gap, so that no profit is missed.
from collections import deque
from math import sqrt

class Relation:
    """How A follows B, learned from the last SIZE minutes: A = middle + ratio * B, give or take `usual`."""
    SIZE = 200

    def __init__(self, rows):
        self.rows = deque()
        self.sa = self.sb = self.sab = self.sbb = self.saa = 0
        self.a0, self.b0 = rows[0]
        for a, b in rows:
            self.add(a, b)

    def count(self, a, b, sign):
        a, b = a - self.a0, b - self.b0
        self.sa += sign * a
        self.sb += sign * b
        self.sab += sign * a * b
        self.sbb += sign * b * b
        self.saa += sign * a * a

    def add(self, a, b):
        self.rows.append((a, b))
        self.count(a, b, 1)
        if len(self.rows) > self.SIZE:
            self.count(*self.rows.popleft(), -1)

    def score(self, a, b):
        n = len(self.rows)
        ma, mb = self.sa / n, self.sb / n
        var = max(1e-9, self.sbb / n - mb * mb)
        cov = self.sab / n - ma * mb
        self.ratio = cov / var
        usual = sqrt(max(1, self.saa / n - ma * ma - self.ratio * cov))
        return ((a - self.a0) - ma - self.ratio * ((b - self.b0) - mb)) / usual

relation, rest = {}, {}

while is_open():
    for pair in next_minute():
        name = pair.name
        if name not in relation:
            relation[name] = Relation(history(pair)[-200:])
            rest[name] = 0
        z = relation[name].score(pair.a, pair.b)
        ratio = relation[name].ratio
        relation[name].add(pair.a, pair.b)
        if rest[name]:
            rest[name] -= 1
            if rest[name] == 0:
                relation[name] = Relation(history(pair)[-60:])
        elif abs(z) > 4:
            hold(pair, 0, 0)          # this is not a gap any more, it is a break
            rest[name] = 80
        elif z > 0.5 and pair.held_a >= 0:
            hold(pair, -100, round(100 * ratio))
        elif z < -0.5 and pair.held_a <= 0:
            hold(pair, 100, -round(100 * ratio))
        elif pair.held_a * z > 0 or False:
            hold(pair, 0, 0)
