# Spread everything over many pages from the start.
from random import randint
PARTS = 4

def choose(title, due):
    ready = []
    for counter in homes(title):
        ticks = load(counter)
        if ticks is not None:
            ready.append((ticks, counter))
    if len(ready) < 2:
        return None
    ready.sort()
    if now() + ready[1][0] > due:
        return None
    return [ready[0][1], ready[1][1]]

def serve(order):
    for part in [randint(0, 9)]:
        title = order.name
        if part > 0:
            title += ' ' + str(part)
        counters = choose(title, order.due)
        if counters:
            hand(order, title, counters)
            return
    turn_away(order)

while is_open():
    wait()
    serve(take())
