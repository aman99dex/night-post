# Never stand still: go round, compare the clock with a note for each engine, touch only what is due.
CIRCLE = 65536


def since(then, now):
    # Right even when the clock went back to 0 in between.
    return (now - then) % CIRCLE


last = [(e.first - e.every) % CIRCLE for e in ENGINES]
opened = [None] * len(ENGINES)

while is_open():
    now = clock()
    for e in ENGINES:
        n = e.number
        if opened[n] is not None and since(opened[n], now) >= e.drop:
            valve(n, False)
            opened[n] = None
        if since(last[n], now) >= e.every:
            valve(n, True)
            opened[n] = now
            last[n] = (last[n] + e.every) % CIRCLE   # from the plan, not from now
    deck = caller()
    if deck:
        reply(deck)
