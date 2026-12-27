# A counter that does not answer is probably just busy.
PARTS = 4

def choose(title, due):
    ready = []
    for counter in homes(title):
        ticks = load(counter)
        if ticks is None:
            ticks = 900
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
