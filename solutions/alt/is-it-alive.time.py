# progress measured in ticks: 3300 is the longest honest letter
last = {}
clock = {}
warming = set()
now = 0
while is_open():
    for w in workers():
        n = w.name
        if n in warming:
            if knock(w) is not None:
                warming.remove(n)
                open_door(w)
                clock[n] = now
            continue
        if w.holding == 0 or w.done != last.get(n):
            clock[n] = now
            last[n] = w.done
        quiet = now - clock.get(n, now)
        if quiet > 3400:
            close_door(w)
            restart(w)
            warming.add(n)
        elif quiet > 1000 or w.holding >= 6:
            close_door(w)
        else:
            open_door(w)
    rest(100)
    now += 100
