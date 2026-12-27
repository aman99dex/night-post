# at a slip, looks one letter ahead to see which kind it was, and never comes back
while is_open():
    wait()
    pair = take()
    i = j = 0
    threads = []
    while i < pair.first and j < pair.second:
        if not same(pair, i, j):
            more_i, more_j = i + 1 < pair.first, j + 1 < pair.second
            if more_i and more_j and same(pair, i + 1, j + 1):
                pass
            elif more_i and same(pair, i + 1, j):
                i += 1
            elif more_j and same(pair, i, j + 1):
                j += 1
        threads.append((i, j))
        i += 1
        j += 1
    answer(pair, threads)
