# Knows that the middle is best, and puts the whole camp in order for every group.
tents = []
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        tents.append(tent)
    answer(group, sorted(tents)[len(tents) // 2])
