# The textbook table, made again for every round.
while is_open():
    wait()
    round = take()
    houses = round.houses
    k = len(houses)
    full = (1 << k) - 1
    best = {}
    for i in range(k):
        best[1 << i, i] = (STEPS[0][houses[i]], -1)
    for mask in range(1, full + 1):
        for i in range(k):
            if not mask >> i & 1 or (mask, i) in best:
                continue
            before = mask ^ 1 << i
            best[mask, i] = min((best[before, j][0] + STEPS[houses[j]][houses[i]], j) for j in range(k) if before >> j & 1)
    last = min(range(k), key=lambda i: best[full, i][0] + STEPS[houses[i]][0])
    order = []
    mask = full
    while last >= 0:
        order.append(houses[last])
        mask, last = mask ^ 1 << last, best[mask, last][1]
    answer(round, order[::-1])
