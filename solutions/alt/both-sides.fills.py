# Two kinds of hour, and a step away from the side where somebody just traded.
import math

class Desk:
    def __init__(self):
        self.old = None
        self.var = 1.0
        self.push = 0.0

    def quote(self, m):
        if self.old is not None:
            step = m.seen - self.old
            self.var = .85 * self.var + .15 * step * step
        self.old = m.seen
        sd = math.sqrt(self.var)
        self.push *= .7
        if m.last == 'bought':
            self.push -= sd
        elif m.last == 'sold':
            self.push += sd
        half = max(3, round(2 + 2.5 * sd))
        middle = round(m.seen + self.push - .8 * m.position)
        bid = middle - half if m.position < 9 else None
        ask = middle + half if m.position > -9 else None
        return bid, ask

desk = Desk()

def quote(market):
    global desk
    if market.beat == 0:
        desk = Desk()
    return desk.quote(market)
