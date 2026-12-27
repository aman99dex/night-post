# Give new workers a fixed time to wake up, then judge them by the knock
miss = {}
while is_open():
    for w in workers():
        n = w.name
        if knock(w) is None:
            close_door(w)
            if w.age > 1500:
                miss[n] = miss.get(n, 0) + 1
                if miss[n] > 12:
                    restart(w)
                    miss[n] = 0
        else:
            miss[n] = 0
            open_door(w)
    rest(200)
