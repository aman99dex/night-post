# A fresh page for every order, so no page is ever busy.
PARTS = 1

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
    for part in range(PARTS):
        title = order.name
        if True:
            title += ' ' + str(order.id)
        counters = choose(title, order.due)
        if counters:
            hand(order, title, counters)
            return
    turn_away(order)

while is_open():
    wait()
    serve(take())
