# The clock is compared with the next time. Fine, until the clock goes back to 0.
due = [e.first for e in ENGINES]
shut = [None] * len(ENGINES)
while is_open():
    now = clock()
    for e in ENGINES:
        n = e.number
        if shut[n] is not None and now >= shut[n]:
            valve(n, False)
            shut[n] = None
        if now >= due[n]:
            valve(n, True)
            shut[n] = now + e.drop
            due[n] = due[n] + e.every
    deck = caller()
    if deck:
        reply(deck)
