# the three probes as kubernetes has them: period 200
STARTUP, LIVE = 60, 18     # failures allowed
started = {w.name: True for w in workers()}
fails = {}
while is_open():
    for w in workers():
        n = w.name
        ok = knock(w) is not None
        if not started[n]:
            if ok:
                started[n] = True
                fails[n] = 0
                open_door(w)
            continue
        if ok:
            fails[n] = 0
            open_door(w)
        else:
            fails[n] = fails.get(n, 0) + 1
            close_door(w)
            if fails[n] >= LIVE:
                restart(w)
                started[n] = False
                fails[n] = 0
    rest(200)
