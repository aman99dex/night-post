from collections import defaultdict

class Book:
    def __init__(self, ship):
        self.ship = ship
        self.loaded = {}       # ship -> barrels that ever came aboard
        self.drunk = {}        # ship -> barrels that were ever drunk
        self.notes = {}        # tag -> thing
        self.crossed = set()   # tags that somebody crossed off
        self.verses = []
        self.n = 0

    def tag(self):
        self.n += 1
        return (self.n, self.ship)

    def load(self, n):
        side = self.loaded if n > 0 else self.drunk
        side[self.ship] = side.get(self.ship, 0) + abs(n)

    def total(self):
        return sum(self.loaded.values()) - sum(self.drunk.values())

    def need(self, thing):
        self.notes[self.tag()] = thing

    def bought(self, thing):
        for tag, name in self.notes.items():
            if name == thing:
                self.crossed.add(tag)

    def to_buy(self):
        return {thing for tag, thing in self.notes.items() if tag not in self.crossed}

    def sing(self, line, after):
        place = self.verses.index(after) + 1 if after in self.verses else 0
        self.verses.insert(place, line)

    def song(self):
        return self.verses

    def letter(self):
        return self

    def hear(self, other):
        for mine, theirs in ((self.loaded, other.loaded), (self.drunk, other.drunk)):
            for ship, n in theirs.items():
                mine[ship] = max(mine.get(ship, 0), n)
        self.notes.update(other.notes)
        self.crossed |= other.crossed
        # put each new line under the line that stands above it in the letter
        above = None
        for line in other.verses:
            if line not in self.verses:
                place = self.verses.index(above) + 1 if above else 0
                self.verses.insert(place, line)
            above = line
        self.n = max(self.n, other.n)
