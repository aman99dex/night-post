# The recursion with a cache. Each answer carries its own threads.
from functools import cache

@cache
def best(pair, i, j):
    if i == 0 or j == 0:
        return i + j, None
    n, rest = best(pair, i - 1, j - 1)
    if same(pair, i - 1, j - 1):
        return n, ((i - 1, j - 1), rest)
    options = ((n + 1, ((i - 1, j - 1), rest)),)
    for a, b in ((i - 1, j), (i, j - 1)):
        n, rest = best(pair, a, b)
        options += ((n + 1, rest),)
    return min(options, key=lambda x: x[0])

while is_open():
    wait()
    pair = take()
    rest = best(pair, pair.first, pair.second)[1]
    threads = []
    while rest:
        thread, rest = rest
        threads.append(thread)
    answer(pair, threads)
