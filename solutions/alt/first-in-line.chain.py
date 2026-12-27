# A chain of orders at each price, as in a real engine, and a sorted list of prices.
from bisect import insort, bisect_left

class Node:
    def __init__(self, id=0, side='', price=0, left=0):
        self.id, self.side, self.price, self.left = id, side, price, left
        self.before = self.after = self

class Level:
    def __init__(self):
        self.end = Node()
        self.lots = 0

levels = {'buy': {}, 'sell': {}}
prices = {'buy': [], 'sell': []}
nodes = {}

def top(side):
    p = prices[side]
    if not p:
        return None
    return p[-1] if side == 'buy' else p[0]

def unhook(node):
    node.before.after = node.after
    node.after.before = node.before
    del nodes[node.id]
    level = levels[node.side][node.price]
    if level.end.after is level.end:
        del levels[node.side][node.price]
        p = prices[node.side]
        p.pop(bisect_left(p, node.price))

def place(order):
    left = order.lots
    buying = order.side == 'buy'
    other = 'sell' if buying else 'buy'
    while left:
        price = top(other)
        if price is None or (price > order.price if buying else price < order.price):
            break
        level = levels[other][price]
        node = level.end.after
        lots = min(left, node.left)
        trade(node.id, price, lots)
        left -= lots
        node.left -= lots
        level.lots -= lots
        if not node.left:
            unhook(node)
    if left:
        side = levels[order.side]
        if order.price not in side:
            side[order.price] = Level()
            insort(prices[order.side], order.price)
        level = side[order.price]
        node = Node(order.id, order.side, order.price, left)
        node.before, node.after = level.end.before, level.end
        node.before.after = level.end.before = node
        nodes[order.id] = node
        level.lots += left

def cancel(id):
    node = nodes.get(id)
    if node:
        levels[node.side][node.price].lots -= node.left
        unhook(node)

def best(side):
    price = top(side)
    return None if price is None else (price, levels[side][price].lots)
