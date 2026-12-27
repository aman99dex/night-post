# Remembers the pieces of each slab by the number of the slab, and the whole list of cuts with them.
from functools import cache


@cache
def cheapest(number, i, j):
    if i >= j:
        return 0, []
    weight = sum(slab.weights[i:j + 1])
    best = None
    for m in range(i, j):
        left, a = cheapest(number, i, m)
        right, b = cheapest(number, m + 1, j)
        price = weight * slab.blades[m] + left + right
        if best is None or price < best[0]:
            best = price, [m] + a + b
    return best


while is_open():
    wait()
    slab = take()
    for m in cheapest(slab.id, 0, len(slab.blades))[1]:
        saw(slab, m)
