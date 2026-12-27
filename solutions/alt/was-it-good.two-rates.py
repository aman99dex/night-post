# Compares two rates with their standard error. The reader's votes are summed over both orders.
from math import sqrt

def z(x, y, n):
    p = (x + y) / (2 * n)
    if p in (0, 1):
        return 0
    return (y - x) / n / sqrt(2 * p * (1 - p) / n)

while is_open():
    change = next_change()
    right = {}
    pairs = []
    for case in CASES:
        o, n = run(change.old, case), run(change.new, case)
        x, y = check(case, o), check(case, n)
        k = right.setdefault(case.kind, [0, 0, 0])
        k[0] += x
        k[1] += y
        k[2] += 1
        if x and y:
            pairs.append((case, o, n))
    total = z(sum(k[0] for k in right.values()), sum(k[1] for k in right.values()), len(CASES))
    if min(z(*k) for k in right.values()) < -2.3 or total < -1.96:
        drop(change)
    elif total > 1.96:
        keep(change)
    else:
        votes = 0
        for case, o, n in pairs[:60]:
            votes += compare(case, n, o) == 1
            votes += compare(case, o, n) == 2
        m = 2 * min(60, len(pairs))
        if votes - m / 2 > 1.96 * sqrt(m) / 2:
            keep(change)
        else:
            drop(change)
