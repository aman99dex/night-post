# Tries every first cut, and remembers nothing.
def cheapest(weights, blades, i, j):
    if i == j:
        return 0, []
    weight = sum(weights[i:j + 1])
    best = None
    for m in range(i, j):
        left, a = cheapest(weights, blades, i, m)
        right, b = cheapest(weights, blades, m + 1, j)
        price = weight * blades[m] + left + right
        if best is None or price < best[0]:
            best = price, [m] + a + b
    return best


while is_open():
    wait()
    slab = take()
    for m in cheapest(slab.weights, slab.blades, 0, len(slab.blades))[1]:
        saw(slab, m)
