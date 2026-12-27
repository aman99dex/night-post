# Weighs the price of a cut against how even it leaves the two pieces, one step ahead.
def cut(slab, i, j):
    if i == j:
        return
    whole = sum(slab.weights[i:j + 1])
    left, best = 0, None
    for m in range(i, j):
        left += slab.weights[m]
        price = whole * slab.blades[m] + 2 * max(left, whole - left)
        if best is None or price < best[0]:
            best = price, m
    saw(slab, best[1])
    cut(slab, i, best[1])
    cut(slab, best[1] + 1, j)


while is_open():
    wait()
    slab = take()
    cut(slab, 0, len(slab.blades))
