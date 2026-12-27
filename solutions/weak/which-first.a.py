# Always makes the cheapest cut that is possible now.
while is_open():
    wait()
    slab = take()
    pieces = [(0, len(slab.blades))]
    while pieces:
        price, m, i, j = min((sum(slab.weights[i:j + 1]) * slab.blades[m], m, i, j) for i, j in pieces for m in range(i, j))
        saw(slab, m)
        pieces.remove((i, j))
        pieces += [p for p in [(i, m), (m + 1, j)] if p[0] < p[1]]
