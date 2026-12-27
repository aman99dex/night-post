import random
n = len(OLD); d = len(OLD[0])
X = [list(r) for r in OLD]
mean = [sum(r[j] for r in X) / n for j in range(d)]
import math
std = [math.sqrt(sum((r[j] - mean[j]) ** 2 for r in X) / (n - 1)) for j in range(d)]
std = [s if s > 1e-12 else 1.0 for s in std]
Z = [[(r[j] - mean[j]) / std[j] for j in range(d)] for r in X]
C = [[0.0] * d for _ in range(d)]
for i in range(d):
    for j in range(i, d):
        C[i][j] = C[j][i] = sum(z[i] * z[j] for z in Z) / n
comps = []
for k in range(WIRE):
    v = [random.random() - 0.5 for _ in range(d)]
    for it in range(30):
        u = [sum(a * b for a, b in zip(row, v)) for row in C]
        norm = math.sqrt(sum(a * a for a in u))
        v = [a / norm for a in u]
    lam = sum(a * sum(b * c for b, c in zip(row, v)) for a, row in zip(v, C))
    comps.append(v)
    for i in range(d):
        for j in range(d):
            C[i][j] -= lam * v[i] * v[j]
agree(mean, [[a * s for a, s in zip(v, std)] for v in comps])
while is_open():
    wait()
    letter = take()
    z = [(x - m) / s for x, m, s in zip(letter.gauges, mean, std)]
    send(letter, [sum(a * b for a, b in zip(v, z)) for v in comps])
