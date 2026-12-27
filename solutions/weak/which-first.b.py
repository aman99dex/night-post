# Cuts every piece as near to the middle of its weight as possible.
def cut(slab, i, j):
    if i == j:
        return
    whole = sum(slab.weights[i:j + 1])
    left, best = 0, None
    for m in range(i, j):
        left += slab.weights[m]
        heavier = max(left, whole - left)
        if best is None or heavier < best[0]:
            best = heavier, m
    saw(slab, best[1])
    cut(slab, i, best[1])
    cut(slab, best[1] + 1, j)


while is_open():
    wait()
    slab = take()
    cut(slab, 0, len(slab.blades))
