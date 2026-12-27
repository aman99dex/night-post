# guards every second level, whichever half is better
while is_open():
    wait()
    note = take()
    totals = [0, 0]
    level, now = 0, [0]
    while now:
        nxt = []
        for n in now:
            h = hut(n)
            totals[level % 2] += h.watch
            nxt += h.below
        now, level = nxt, level + 1
    answer(note, max(totals))
