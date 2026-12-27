# allows 0 slips, then 1, then 2, and stops at the first number that works
def fits(pair, i, j, k, threads):
    if k < abs((pair.first - i) - (pair.second - j)):
        return None
    while i < pair.first and j < pair.second and same(pair, i, j):
        threads = ((i, j), threads)
        i += 1
        j += 1
    if i == pair.first or j == pair.second:
        return threads
    if k == 0:
        return None
    return (fits(pair, i + 1, j + 1, k - 1, ((i, j), threads)) or fits(pair, i + 1, j, k - 1, threads)
            or fits(pair, i, j + 1, k - 1, threads))
while is_open():
    wait()
    pair = take()
    k = 0
    while not (found := fits(pair, 0, 0, k, ())):
        k += 1
    threads = []
    while found:
        threads.append(found[0])
        found = found[1]
    answer(pair, threads)
