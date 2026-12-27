# Three misses in a row, then restart. New workers get time, but busy ones do not
miss = {}
while is_open():
    for w in workers():
        n = w.name
        if knock(w) is None:
            if w.age < 10000:
                close_door(w)
                continue
            miss[n] = miss.get(n, 0) + 1
            if miss[n] >= 3:
                close_door(w)
                restart(w)
                miss[n] = 0
        else:
            open_door(w)
            miss[n] = 0
    rest(200)
