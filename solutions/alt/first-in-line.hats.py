# A deque for each price. Whoever cancels keeps standing there with no lots, and is skipped at the front.
from collections import deque

lines = {'buy': {}, 'sell': {}}
lots_at = {'buy': {}, 'sell': {}}
orders = {}

class Resting:
    def __init__(self, order, left):
        self.id, self.side, self.price, self.left = order.id, order.side, order.price, left

def top(side):
    prices = [p for p in lots_at[side]]
    if not prices:
        return None
    return max(prices) if side == 'buy' else min(prices)

def less(side, price, lots):
    lots_at[side][price] -= lots
    if lots_at[side][price] == 0:
        del lots_at[side][price]
        del lines[side][price]

def place(order):
    left = order.lots
    other = 'sell' if order.side == 'buy' else 'buy'
    while left:
        price = top(other)
        if price is None or (price > order.price if order.side == 'buy' else price < order.price):
            break
        line = lines[other][price]
        while line[0].left == 0:
            line.popleft()
        first = line[0]
        lots = min(left, first.left)
        trade(first.id, price, lots)
        left -= lots
        first.left -= lots
        less(other, price, lots)
    if left:
        r = Resting(order, left)
        orders[order.id] = r
        if order.price not in lines[order.side]:
            lines[order.side][order.price] = deque()
            lots_at[order.side][order.price] = 0
        lines[order.side][order.price].append(r)
        lots_at[order.side][order.price] += left

def cancel(id):
    r = orders.pop(id, None)
    if r and r.left:
        less(r.side, r.price, r.left)
        r.left = 0

def best(side):
    price = top(side)
    return None if price is None else (price, lots_at[side][price])
