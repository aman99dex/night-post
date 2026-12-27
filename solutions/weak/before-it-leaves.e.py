# Every rule, but the orders are counted from zero in every new second.
from collections import deque

class Desk:
    def __init__(self):
        self.held = 0          # what we own now
        self.buys = 0          # still open on each side
        self.sells = 0
        self.cash = 0
        self.price = 0
        self.stopped = False
        self.second = -1
        self.count = 0
        self.ids = set()
        self.times = deque()

    def stop(self, name):
        if not self.stopped:
            self.stopped = True
            kill(name)

    def look(self, name):
        if self.cash + self.held * self.price < -MAX_LOSS:
            self.stop(name)

desks = {}

def desk(name):
    if name not in desks:
        desks[name] = Desk()
    return desks[name]

def on_order(order):
    d = desk(order.desk)
    if d.stopped:
        return False
    second = order.time // SECOND
    if second != d.second:
        d.second, d.count = second, 0
    d.count += 1
    if d.count > RATE:
        d.stop(order.desk)
        return False
    if order.id in d.ids:
        return False
    d.ids.add(order.id)
    if order.size > MAX_SIZE:
        return False
    if order.side == 'buy':
        if order.price > d.price + COLLAR or d.held + d.buys + order.size > LIMIT:
            return False
        d.buys += order.size
    else:
        if order.price < d.price - COLLAR or d.held - d.sells - order.size < -LIMIT:
            return False
        d.sells += order.size
    order_left[order.desk, order.id] = order.size
    return True

order_left = {}

def on_fill(order, size, price):
    d = desk(order.desk)
    order_left[order.desk, order.id] -= size
    if order.side == 'buy':
        d.buys -= size
        d.held += size
        d.cash -= size * price
    else:
        d.sells -= size
        d.held -= size
        d.cash += size * price
    d.look(order.desk)

def on_done(order):
    d = desk(order.desk)
    left = order_left.pop((order.desk, order.id))
    if order.side == 'buy':
        d.buys -= left
    else:
        d.sells -= left

def on_price(name, price):
    d = desk(name)
    d.price = price
    d.look(name)
