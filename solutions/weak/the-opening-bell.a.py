# Everything is there, but a missing message is simply skipped.
class Book:
    """The book as the feed tells it. true is False while a message is missing."""
    def __init__(self):
        self.last = 0
        self.held_back = {}
        self.missing = 0
        self.true = True
        self.clear()

    def clear(self):
        self.orders = {}
        self.levels = {'buy': {}, 'sell': {}}

    def change(self, side, price, size):
        level = self.levels[side]
        left = level.get(price, 0) + size
        if left:
            level[price] = left
        else:
            del level[price]

    def add(self, id, side, price, size):
        self.orders[id] = (side, price, size)
        self.change(side, price, size)

    def apply(self, m):
        self.last = m.seq
        if m.kind == 'add':
            self.add(m.id, m.side, m.price, m.size)
        elif m.kind == 'cut' or m.kind == 'gone':
            if m.id not in self.orders:
                return
            side, price, size = self.orders[m.id]
            n = size if m.kind == 'gone' else m.size
            self.change(side, price, -n)
            if n == size:
                del self.orders[m.id]
            else:
                self.orders[m.id] = (side, price, size - n)
        elif m.kind == 'close':
            self.clear()

    def ready(self):
        """Everything that can be applied now, in order."""
        while self.last + 1 in self.held_back:
            m = self.held_back.pop(self.last + 1)
            self.apply(m)
            yield m
        self.true = not self.held_back

    def hear(self, m):
        if m.seq <= self.last:
            return
        self.held_back[m.seq] = m
        if self.last + 1 not in self.held_back and len(self.held_back) > 3:
            self.last = min(self.held_back) - 1
        yield from self.ready()

    def repair(self):
        s = snapshot()
        if s.seq <= self.last:
            return
        self.clear()
        for id, side, price, size in s.orders:
            self.add(id, side, price, size)
        self.last = s.seq
        self.held_back = {k: m for k, m in self.held_back.items() if k > s.seq}


def opening_price(book):
    best = None
    buys, sells = book.levels['buy'], book.levels['sell']
    for p in sorted(set(buys) | set(sells)):
        b = sum(n for price, n in buys.items() if price >= p)
        s = sum(n for price, n in sells.items() if price <= p)
        key = (-min(b, s), abs(b - s), p)
        if best is None or key < best:
            best = key
    return best[2]


book = Book()
trading = False
standing = None

def offer(centre, held):
    """Send only what is new. A centre of None takes both quotes back."""
    global standing
    if (centre, held) != standing:
        if centre is None:
            quote(None, 0, None, 0)
        else:
            quote(centre - 2, min(20, CAP - held), centre + 2, min(20, CAP + held))
        standing = (centre, held)

while is_open():
    m = next_message()
    if m is None:
        break
    for x in book.hear(m):
        if x.kind == 'bell':
            open_at(opening_price(book))
        elif x.kind == 'start':
            trading = True
        elif x.kind == 'close':
            trading = False
            standing = None
    if not trading:
        continue
    if not book.true:
        offer(None, 0)
        continue
    held = position()
    middle = (max(book.levels['buy']) + min(book.levels['sell'])) / 2
    offer(round(middle - held / 25), held)      # own much: lower both prices
