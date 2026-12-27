# Goes on from the last stop: counts the tents on both sides and moves to the next tent while that helps.
tents = []
stop = 0
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        tents.append(tent)
    while True:
        below = sum(1 for t in tents if t < stop)
        above = sum(1 for t in tents if t > stop)
        if above > len(tents) / 2:
            stop = min(t for t in tents if t > stop)
        elif below > len(tents) / 2:
            stop = max(t for t in tents if t < stop)
        else:
            break
    answer(group, stop)
