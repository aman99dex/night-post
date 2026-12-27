# One object for each engine, and a long clock made from the short one.
class Clock:
    def __init__(self):
        self.raw = clock()
        self.total = self.raw

    def read(self):
        raw = clock()
        self.total += (raw - self.raw) % 65536
        self.raw = raw
        return self.total


class Oiler:
    def __init__(self, engine, now):
        self.engine = engine
        self.due = now + (engine.first - now) % 65536
        self.shut = None

    def turn(self, now):
        if self.shut is not None and now >= self.shut:
            valve(self.engine.number, False)
            self.shut = None
        if now >= self.due:
            valve(self.engine.number, True)
            self.shut = now + self.engine.drop
            self.due += self.engine.every


watch = Clock()
oilers = [Oiler(e, watch.read()) for e in ENGINES]
while is_open():
    for o in oilers:
        o.turn(watch.read())
    deck = caller()
    if deck is not None:
        reply(deck)
