# counts receipts; one more on the wire after each full round without a loss
todo = list(range(MESSAGES))[::-1]
flying = []
limit = 2
good = 0
ignore_until = 0
tick = {}

while is_open():
    while todo and len(flying) < limit:
        n = todo.pop()
        send(n)
        tick[n] = clock()
        flying.append(n)
    got = listen(6200)
    if got is None:
        todo.extend(reversed(flying))
        flying = []
        limit = max(1, limit // 2)
        good = 0
    elif got in flying:
        i = flying.index(got)
        lost = flying[:i]
        flying = flying[i + 1:]
        if lost:
            todo.extend(reversed(lost))
            if tick[lost[0]] >= ignore_until:
                limit = max(1, limit // 2)
                ignore_until = clock()
            good = 0
        else:
            good += 1
            if good >= limit:
                limit += 1
                good = 0
