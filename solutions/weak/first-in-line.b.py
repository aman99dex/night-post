# Whoever has traded a part goes back to the end of the line.
class Level:
    def __init__(self):
        self.line = {}      # id -> order. A dict remembers who came first
        self.lots = 0       # all lots at this price

class Resting:
    def __init__(self, order, left):
        self.id = order.id
        self.side = order.side
        self.price = order.price
        self.left = left

levels = {'buy': {}, 'sell': {}}    # side -> price -> Level
orders = {}                         # id -> Resting

def top(side):
    if not levels[side]:
        return None
    return max(levels[side]) if side == 'buy' else min(levels[side])

def leave(order):
    level = levels[order.side][order.price]
    del level.line[order.id]
    del orders[order.id]
    if not level.line:
        del levels[order.side][order.price]

def place(order):
    left = order.lots
    other = 'sell' if order.side == 'buy' else 'buy'
    while left:
        price = top(other)
        if price is None or (price > order.price if order.side == 'buy' else price < order.price):
            break
        level = levels[other][price]
        while left and level.line:
            first = level.line[next(iter(level.line))]
            lots = min(left, first.left)
            trade(first.id, price, lots)
            left -= lots
            first.left -= lots
            level.lots -= lots
            if first.left == 0:
                leave(first)
            else:
                # had its turn, so to the end of the line
                del level.line[first.id]
                level.line[first.id] = first
    if left:
        mine = levels[order.side]
        if order.price not in mine:
            mine[order.price] = Level()
        level = mine[order.price]
        orders[order.id] = level.line[order.id] = Resting(order, left)
        level.lots += left

def cancel(id):
    order = orders.get(id)
    if order:
        levels[order.side][order.price].lots -= order.left
        leave(order)

def best(side):
    price = top(side)
    if price is None:
        return None
    return price, levels[side][price].lots
