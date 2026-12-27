# Opposite luck for every game, with the cousin on top where there is one. Stops at two and a half errors.
import random

class Tally:
    def __init__(self):
        self.n = 0
        self.mx = self.my = self.sxx = self.sxy = self.syy = 0.0
    def add(self, x, y):
        self.n += 1
        dx, dy = x - self.mx, y - self.my
        self.mx += dx / self.n
        self.my += dy / self.n
        self.sxx += dx * (x - self.mx)
        self.sxy += dx * (y - self.my)
        self.syy += dy * (y - self.my)

while is_open():
    wait()
    bet = take()
    t = Tally()
    while True:
        u = [random.random() for _ in range(8)]
        v = [1 - x for x in u]
        y = (bet.play(u) + bet.play(v)) / 2
        x = (bet.cousin(u) + bet.cousin(v)) / 2 if bet.cousin else 0
        t.add(x, y)
        if t.n < 20:
            continue
        beta = t.sxy / t.sxx if t.sxx else 0
        rest = (t.syy - beta * t.sxy) / (t.n - 2)
        if 2.5 * (rest / t.n) ** 0.5 < bet.within:
            break
    answer(bet, t.my - beta * (t.mx - bet.cousin_average) if bet.cousin else t.my)
