# One heap for each side. A cancelled order stays in the heap until it comes to the top.
import heapq
from collections import defaultdict

heaps = {'buy': [], 'sell': []}
left = {}       # id -> lots that still wait
where = {}      # id -> (side, price)
total = {'buy': defaultdict(int), 'sell': defaultdict(int)}

def first(side):
    heap = heaps[side]
    while heap and heap[0][1] not in left:
        heapq.heappop(heap)
    return heap[0] if heap else None

def place(order):
    lots = order.lots
    other = 'sell' if order.side == 'buy' else 'buy'
    while lots:
        top = first(other)
        if top is None:
            break
        price, id = abs(top[0]), top[1]
        if order.side == 'buy' and price > order.price or order.side == 'sell' and price < order.price:
            break
        n = min(lots, left[id])
        trade(id, price, n)
        lots -= n
        left[id] -= n
        total[other][price] -= n
        if left[id] == 0:
            del left[id]
    if lots:
        left[order.id] = lots
        where[order.id] = (order.side, order.price)
        total[order.side][order.price] += lots
        heapq.heappush(heaps[order.side], (-order.price if order.side == 'buy' else order.price, order.id))

def cancel(id):
    if id in left:
        side, price = where[id]
        total[side][price] -= left.pop(id)

def best(side):
    top = first(side)
    if top is None:
        return None
    price = abs(top[0])
    return price, total[side][price]
