# joins only equal letters, as many as possible: a wrong letter then counts as one left out and one too many
while is_open():
    wait()
    pair = take()
    above = [0] * (pair.second + 1)
    most = [above]
    for i in range(pair.first):
        row = [0]
        for j in range(pair.second):
            row.append(above[j] + 1 if same(pair, i, j) else max(above[j + 1], row[j]))
        most.append(row)
        above = row
    threads = []
    i, j = pair.first, pair.second
    while i and j:
        if most[i][j] == most[i - 1][j]:
            i -= 1
        elif most[i][j] == most[i][j - 1]:
            j -= 1
        else:
            i -= 1
            j -= 1
            threads.append((i, j))
    answer(pair, threads)
