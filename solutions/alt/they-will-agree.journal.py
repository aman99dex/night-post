# Keeps every change that was ever made, and works out the answer from all of them.
from collections import Counter
class Book:
    def __init__(self, ship):
        self.ship = ship
        self.seen = {}      # (number, ship) -> what happened
        self.top = 0
    def add(self, *what):
        self.top += 1
        self.seen[(self.top, self.ship)] = what
    def load(self, n):
        self.add('load', n)
    def total(self):
        return sum(e[1] for e in self.seen.values() if e[0] == 'load')
    def live(self):
        off = {t for e in self.seen.values() if e[0] == 'off' for t in e[1]}
        return {k: e[1] for k, e in self.seen.items() if e[0] == 'need' and k not in off}
    def need(self, thing):
        self.add('need', thing)
    def bought(self, thing):
        self.add('off', [k for k, x in self.live().items() if x == thing])
    def to_buy(self):
        return sorted(set(self.live().values()))
    def sing(self, line, after):
        self.add('line', line, after)
    def song(self):
        # play the lines again from the oldest to the newest, each one directly under its neighbour
        out = []
        for k in sorted(k for k, e in self.seen.items() if e[0] == 'line'):
            _, line, after = self.seen[k]
            out.insert(out.index(after) + 1 if after else 0, line)
        return out
    def letter(self):
        return self.seen
    def hear(self, seen):
        self.seen.update(seen)
        self.top = max(n for n, ship in self.seen) if self.seen else 0
