# A line gets a place between its neighbours, as a fraction. Barrels: each ship has its own page with a page number.
import random
class Book:
    def __init__(self, ship):
        self.me = ship
        self.pages = {ship: (0, 0)}
        self.things = {}    # thing -> set of tags
        self.gone = set()
        self.place = {}     # line -> (place, ship)
        self.k = 0
    def load(self, n):
        v, have = self.pages[self.me]
        self.pages[self.me] = (v + 1, have + n)
    def total(self):
        return sum(n for v, n in self.pages.values())
    def need(self, thing):
        self.k += 1
        self.things.setdefault(thing, set()).add(f'{self.me}{self.k}')
    def bought(self, thing):
        self.gone |= self.things.get(thing, set())
        self.things[thing] = set()
    def to_buy(self):
        return [t for t, tags in self.things.items() if tags]
    def song(self):
        return sorted(self.place, key=self.place.get)
    def sing(self, line, after):
        now = self.song()
        i = now.index(after) + 1 if after else 0
        low = self.place[now[i - 1]][0] if i else 0.0
        high = self.place[now[i]][0] if i < len(now) else low + 1.0
        self.place[line] = (low + (high - low) * (0.3 + 0.4 * random.random()), self.me)
    def letter(self):
        return (self.pages, self.things, self.gone, self.place)
    def hear(self, letter):
        pages, things, gone, place = letter
        for s, p in pages.items():
            self.pages[s] = max(p, self.pages.get(s, (0, 0)))
        self.gone |= gone
        for t, tags in things.items():
            self.things[t] = (self.things.get(t, set()) | tags) - self.gone
        self.place.update(place)
