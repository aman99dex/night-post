# Remembers every piece, but forgets that it belonged to another slab.
from functools import cache


@cache
def cheapest(i, j):
    if i == j:
        return 0, None
    weight = sum(slab.weights[i:j + 1])
    return min((weight * slab.blades[m] + cheapest(i, m)[0] + cheapest(m + 1, j)[0], m) for m in range(i, j))


def cut(i, j):
    if i < j:
        m = cheapest(i, j)[1]
        saw(slab, m)
        cut(i, m)
        cut(m + 1, j)


while is_open():
    wait()
    slab = take()
    cut(0, len(slab.blades))
