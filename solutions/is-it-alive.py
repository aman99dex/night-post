warming = set()  # restarted, and has not answered a knock since
last = {}        # name -> letters done when we last looked
still = {}       # name -> rounds without any progress
while is_open():
    for w in workers():
        n = w.name
        if n in warming:
            if knock(w) is None:
                continue                # door is shut, let it wake up in peace
            warming.discard(n)
        if w.done != last.get(n) or w.holding == 0:
            last[n] = w.done
            still[n] = 0
        else:
            still[n] += 1
        if still[n] > 12:               # letters in hand and nothing finished for a long time
            close_door(w)
            restart(w)
            warming.add(n)
            still[n] = 0
        elif w.holding > 5 or still[n] > 5:
            close_door(w)               # busy or strange: no new letters for now
        else:
            open_door(w)
    rest(200)
