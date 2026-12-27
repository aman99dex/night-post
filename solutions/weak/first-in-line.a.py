# One list for each price, and the total is kept. To cancel, look for the order in its list.
levels = {'buy': {}, 'sell': {}}
lots_at = {'buy': {}, 'sell': {}}
orders = {}

class Resting:
    def __init__(self, order, left):
        self.id = order.id
        self.side = order.side
        self.price = order.price
        self.left = left

def top(side):
    if not levels[side]:
        return None
    return max(levels[side]) if side == 'buy' else min(levels[side])

def leave(order):
    line = levels[order.side][order.price]
    line.remove(order)
    del orders[order.id]
    if not line:
        del levels[order.side][order.price]
        del lots_at[order.side][order.price]

def place(order):
    left = order.lots
    other = 'sell' if order.side == 'buy' else 'buy'
    while left:
        price = top(other)
        if price is None or (price > order.price if order.side == 'buy' else price < order.price):
            break
        first = levels[other][price][0]
        lots = min(left, first.left)
        trade(first.id, price, lots)
        left -= lots
        first.left -= lots
        lots_at[other][price] -= lots
        if first.left == 0:
            leave(first)
    if left:
        r = Resting(order, left)
        orders[order.id] = r
        levels[order.side].setdefault(order.price, []).append(r)
        lots_at[order.side][order.price] = lots_at[order.side].get(order.price, 0) + left

def cancel(id):
    if id in orders:
        order = orders[id]
        lots_at[order.side][order.price] -= order.left
        leave(order)

def best(side):
    price = top(side)
    return None if price is None else (price, lots_at[side][price])
