# Counts from the moment it got there, so every round adds a little.
last = [(e.first - e.every) % 65536 for e in ENGINES]
opened = [None] * len(ENGINES)
while is_open():
    now = clock()
    for e in ENGINES:
        n = e.number
        if opened[n] is not None and (now - opened[n]) % 65536 >= e.drop:
            valve(n, False)
            opened[n] = None
        if (now - last[n]) % 65536 >= e.every:
            valve(n, True)
            opened[n] = now
            last[n] = now
    deck = caller()
    if deck:
        reply(deck)
