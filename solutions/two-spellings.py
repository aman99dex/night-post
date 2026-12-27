# fewest[i][j]: the fewest slips between the first i letters and the first j letters
while is_open():
    wait()
    pair = take()
    above = list(range(pair.second + 1))
    fewest = [above]
    for i in range(1, pair.first + 1):
        corner, left = i - 1, i
        row = [left]
        for j in range(1, pair.second + 1):
            up = above[j]
            if same(pair, i - 1, j - 1):
                left = corner
            else:
                left = 1 + min(corner, up, left)
            corner = up
            row.append(left)
        fewest.append(row)
        above = row
    threads = []
    i, j = pair.first, pair.second
    while i and j:
        here = fewest[i][j]
        if here == fewest[i - 1][j] + 1:
            i -= 1
        elif here == fewest[i][j - 1] + 1:
            j -= 1
        else:
            i -= 1
            j -= 1
            threads.append((i, j))
    answer(pair, threads)
