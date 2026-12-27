# East is home. West is the spare, and everybody goes back when the east is well.
from math import ceil

COAST = {'east': 'west', 'west': 'east'}
KEY, TTL, TRIES = 4, 3, 2

class Guard:
    def __init__(self):
        self.at = 'east'
        self.fails = 0
        self.ends = 0
        self.calm = 0

    def lend(self, coast):
        if lend_key(coast, KEY):
            self.ends = beat() + KEY
            return True
        return False

    def move(self, to):
        """A planned move: no page is lost."""
        sign(to, TTL)
        if lend_key(self.at, 0):
            self.ends = beat()
        if behind(to) == 0 and self.lend(to):
            self.at = to
            self.calm = 0

    def step(self):
        other = COAST[self.at]
        need = ceil(load() * 1.12 / 50)
        self.fails = self.fails + 1 if not (probe(self.at) or probe(self.at)) else 0
        rough = {c: wind(c) >= 5 for c in COAST}
        rent(self.at, need)
        rent(other, need if rough[self.at] or self.fails or self.calm > 15 else ceil(need * .5))
        self.calm = self.calm + 1 if self.at == 'west' and not rough['east'] and behind('east') is not None else 0
        ok = ready(other) >= need and behind(other) is not None
        if self.fails > TRIES:
            sign(other, TTL)
            if beat() >= self.ends and self.lend(other):
                self.at, self.fails, self.calm = other, 0, 0
        elif self.fails == 0 and ok and not rough[other] and (rough[self.at] or self.calm > 25):
            self.move(other)
        else:
            sign(self.at, TTL)
            self.lend(self.at)

guard = Guard()
while is_open():
    guard.step()
    next_beat()
