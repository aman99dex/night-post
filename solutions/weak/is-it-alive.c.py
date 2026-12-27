# Restart only without progress, but leave every door open
last = {}
still = {}
while is_open():
    for w in workers():
        n = w.name
        if w.done != last.get(n) or w.holding == 0:
            last[n] = w.done
            still[n] = 0
        else:
            still[n] += 1
            if still[n] > 12:
                restart(w)
                still[n] = 0
    rest(200)
