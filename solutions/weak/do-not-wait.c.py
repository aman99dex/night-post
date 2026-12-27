# Timers for the engines, but it still stands still while a valve is open, in small pieces, listening for calls.
last = [(e.first - e.every) % 65536 for e in ENGINES]
while is_open():
    for e in ENGINES:
        n = e.number
        if (clock() - last[n]) % 65536 >= e.every:
            last[n] = (last[n] + e.every) % 65536
            valve(n, True)
            t = clock()
            while (clock() - t) % 65536 < e.drop:
                deck = caller()
                if deck:
                    reply(deck)
                delay(2)
            valve(n, False)
    deck = caller()
    if deck:
        reply(deck)
