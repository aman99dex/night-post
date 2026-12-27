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
        side = self.loaded if n > 0 else self.drunk
        side[self.ship] = side.get(self.ship, 0) + abs(n)

    def total(self):
        return sum(self.loaded.values()) - sum(self.drunk.values())

    def need(self, thing):
        self.notes[thing] = (self.tag(), True)

    def bought(self, thing):
        # the last word about a thing wins
        self.notes[thing] = (self.tag(), False)

    def to_buy(self):
        return {thing for thing, (tag, on) in self.notes.items() if on}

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
        for thing, word in other.notes.items():
            if thing not in self.notes or word[0] > self.notes[thing][0]:
                self.notes[thing] = word
        self.crossed |= other.crossed
        self.lines.update(other.lines)
        self.n = max(self.n, other.n)
