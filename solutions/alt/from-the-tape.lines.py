# Each line comes in order. So when both lines are past a number, it is lost for certain.
from collections import deque

class Book:
    def __init__(self, rows=()):
        self.orders = {}
        self.lots = {'buy': {}, 'sell': {}}
        for id, side, price, lots in rows:
            self.add(id, side, price, lots)

    def add(self, id, side, price, lots):
        self.orders[id] = [side, price, lots]
        self.lots[side][price] = self.lots[side].get(price, 0) + lots

    def less(self, id, lots=None):
        order = self.orders[id]
        side, price, left = order
        gone = left if lots is None else lots
        order[2] = left - gone
        if order[2] == 0:
            del self.orders[id]
        level = self.lots[side]
        level[price] -= gone
        if level[price] == 0:
            del level[price]

    def apply(self, p):
        if p.kind == 'add':
            self.add(p.id, p.side, p.price, p.lots)
        else:
            self.less(p.id, p.lots if p.kind == 'trade' else None)

    def write(self):
        bid = max(self.lots['buy'], default=None)
        ask = min(self.lots['sell'], default=None)
        if bid is None or ask is None:
            hide()
        else:
            show(bid, self.lots['buy'][bid], ask, self.lots['sell'][ask])

book = Book()
last = 0
held = {}
seen = {'A': 0, 'B': 0}
gap_at = 0
waiting = False

while is_open():
    p = listen()
    if p is not None:
        if p.kind == 'snapshot':
            waiting = False
            if p.seq > last:
                book = Book(p.orders)
                last = p.seq
                for n in list(held):
                    if n <= last:
                        del held[n]
        else:
            seen[p.line] = p.seq
            if p.seq > last:
                held[p.seq] = p
        before = last
        while last + 1 in held:
            last += 1
            book.apply(held.pop(last))
        if last != before or p.kind == 'snapshot':
            gap_at = clock()
            if not held:
                book.write()
    if not held:
        gap_at = clock()
    elif min(seen.values()) > last + 1 or clock() - gap_at > 900:
        hide()
        if not waiting:
            ask_snapshot()
            waiting = True
