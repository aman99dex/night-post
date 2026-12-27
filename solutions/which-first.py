def cut_all(slab):
    weights, blades = slab.weights, slab.blades
    best = {}

    def cheapest(i, j):
        if i == j:
            return 0
        if (i, j) not in best:
            weight = sum(weights[i:j + 1])
            best[i, j] = min((weight * blades[m] + cheapest(i, m) + cheapest(m + 1, j), m) for m in range(i, j))
        return best[i, j][0]

    def cut(i, j):
        if i < j:
            m = best[i, j][1]
            saw(slab, m)
            cut(i, m)
            cut(m + 1, j)

    cheapest(0, len(blades))
    cut(0, len(blades))


while is_open():
    wait()
    cut_all(take())
