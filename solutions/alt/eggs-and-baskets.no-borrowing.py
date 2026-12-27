# Never borrows. Moves one share after the other to its best place until nothing changes.
def split(record):
    T, N = len(record), len(record[0])
    m = [sum(row[i] for row in record) / T for i in range(N)]
    cols = [[row[i] - m[i] for row in record] for i in range(N)]
    C = [[sum(a * b for a, b in zip(x, y)) / T for y in cols] for x in cols]
    w = [1 / C[i][i] for i in range(N)]
    for _ in range(60):
        for i in range(N):
            rest = sum(C[i][j] * w[j] for j in range(N)) - C[i][i] * w[i]
            w[i] = max(0, (1 - rest) / C[i][i])
    s = sum(w)
    return [x / s for x in w]
