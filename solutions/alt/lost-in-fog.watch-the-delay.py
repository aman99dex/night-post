# never waits for a loss: when receipts take longer than on a quiet line, the tray is filling
flying = {}
todo = list(range(MESSAGES))
todo.reverse()
quiet = 10 ** 9      # the fastest receipt so far
limit = 4

while is_open():
    while todo and len(flying) < limit:
        n = todo.pop()
        send(n)
        flying[n] = clock()
    got = listen(7000)
    if got is None:
        todo.extend(flying)
        flying.clear()
        limit = 2
        continue
    if got not in flying:
        continue
    took = clock() - flying[got]
    quiet = min(quiet, took)
    for n in list(flying):
        del flying[n]
        if n == got:
            break
        todo.append(n)
        limit = max(2, limit * 0.9)
    in_tray = len(flying) * (1 - quiet / took)
    if in_tray < 2:
        limit += 2 / limit
    elif in_tray > 4:
        limit = max(2, limit - 2 / limit)
