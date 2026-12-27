# The same from short pieces to long ones, in a table.
while is_open():
    wait()
    slab = take()
    weights, blades = slab.weights, slab.blades
    n = len(weights)
    before = [0]
    for w in weights:
        before.append(before[-1] + w)
    price = [[0] * n for _ in range(n)]
    first = [[0] * n for _ in range(n)]
    for size in range(2, n + 1):
        for i in range(n - size + 1):
            j = i + size - 1
            weight = before[j + 1] - before[i]
            price[i][j] = float('inf')
            for m in range(i, j):
                p = weight * blades[m] + price[i][m] + price[m + 1][j]
                if p < price[i][j]:
                    price[i][j] = p
                    first[i][j] = m
    pieces = [(0, n - 1)]
    while pieces:
        i, j = pieces.pop()
        if i < j:
            m = first[i][j]
            saw(slab, m)
            pieces += [(i, m), (m + 1, j)]
