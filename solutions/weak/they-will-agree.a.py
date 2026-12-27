from collections import defaultdict

class Book:
    def __init__(self, ship):
        self.ship = ship
        self.loaded = {}       # ship -> barrels that ever came aboard
        self.drunk = {}        # ship -> barrels that were ever drunk
        self.notes = {}        # tag -> thing
        self.crossed = set()   # tags that somebody crossed off
        self.lines = {}        # line -> (tag, the line above it)
        self.n = 0

    def tag(self):
        self.n += 1
        return (self.n, self.ship)

    def load(self, n):
        # one number for each ship, and the bigger one is the newer one
        self.loaded[self.ship] = self.loaded.get(self.ship, 0) + n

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
        self.lines[line] = (self.tag(), after)

    def song(self):
        under = defaultdict(list)
        for line, (tag, after) in self.lines.items():
            under[after].append((tag, line))
        out = []
        def walk(at):
            for tag, line in sorted(under[at], reverse=True):
                out.append(line)
                walk(line)
        walk(None)
        return out

    def letter(self):
        return self

    def hear(self, other):
        for mine, theirs in ((self.loaded, other.loaded), (self.drunk, other.drunk)):
            for ship, n in theirs.items():
                mine[ship] = max(mine.get(ship, 0), n)
        self.notes.update(other.notes)
        self.crossed |= other.crossed
        self.lines.update(other.lines)
        self.n = max(self.n, other.n)
