# Soft marks first, hard veins last, when the pieces are light. In the middle, if there is a choice.
def cut(slab, i, j):
    if i == j:
        return
    m = min(range(i, j), key=lambda m: (slab.blades[m], abs(2 * m + 1 - i - j)))
    saw(slab, m)
    cut(slab, i, m)
    cut(slab, m + 1, j)


while is_open():
    wait()
    slab = take()
    cut(slab, 0, len(slab.blades))
