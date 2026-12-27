# tries every kind of slip, and asks the same question again and again
def best(pair, i, j):
    # (slips, threads), the threads as pairs inside pairs
    if i == pair.first:
        return pair.second - j, None
    if j == pair.second:
        return pair.first - i, None
    n, rest = best(pair, i + 1, j + 1)
    if same(pair, i, j):
        return n, ((i, j), rest)
    a, b = best(pair, i + 1, j), best(pair, i, j + 1)
    return min((n + 1, ((i, j), rest)), (a[0] + 1, a[1]), (b[0] + 1, b[1]), key=lambda x: x[0])
while is_open():
    wait()
    pair = take()
    rest, threads = best(pair, 0, 0)[1], []
    while rest:
        threads.append(rest[0])
        rest = rest[1]
    answer(pair, threads)
