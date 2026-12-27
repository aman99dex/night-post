# Finds the fleets first: boats that move together share one basket. Then the calm baskets get more.
def split(record):
    T, N = len(record), len(record[0])
    m = [sum(r[i] for r in record) / T for i in range(N)]
    C = [[sum((r[i] - m[i]) * (r[j] - m[j]) for r in record) / (T - 1) for j in range(N)] for i in range(N)]
    free = set(range(N))
    groups = []
    while free:
        a = max(free, key=lambda i: sum(C[i][j] / (C[i][i] * C[j][j]) ** 0.5 > 0.45 for j in free))
        g = [j for j in free if C[a][j] / (C[a][a] * C[j][j]) ** 0.5 > 0.45]
        groups.append(g)
        free -= set(g)
    w = [0.0] * N
    for g in groups:
        inner = {i: 1 / C[i][i] for i in g}
        s = sum(inner.values())
        inner = {i: x / s for i, x in inner.items()}
        risk = sum(inner[i] * inner[j] * C[i][j] for i in g for j in g)
        for i in g:
            w[i] = inner[i] / risk
    s = sum(w)
    return [x / s for x in w]
