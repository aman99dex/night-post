# Sample table, mixed one to four with the average shake on the corner line. Solved by Gauss and Jordan.
def split(record):
    T, N = len(record), len(record[0])
    m = [sum(row[i] for row in record) / T for i in range(N)]
    C = [[sum((r[i] - m[i]) * (r[j] - m[j]) for r in record) / (T - 1) for j in range(N)] for i in range(N)]
    mid = sum(C[i][i] for i in range(N)) / N
    M = [[0.75 * C[i][j] + (0.25 * mid if i == j else 0) for j in range(N)] + [1.0] for i in range(N)]
    for i in range(N):
        p = M[i][i]
        M[i] = [x / p for x in M[i]]
        for k in range(N):
            if k != i:
                f = M[k][i]
                M[k] = [a - f * b for a, b in zip(M[k], M[i])]
    w = [row[N] for row in M]
    s = sum(w)
    return [x / s for x in w]
