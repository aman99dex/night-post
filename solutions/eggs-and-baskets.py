def together(record):
    # How each pair of boats moves together: the average of the products of their distances from usual.
    days, boats = len(record), len(record[0])
    usual = [sum(day[i] for day in record) / days for i in range(boats)]
    off = [[day[i] - usual[i] for day in record] for i in range(boats)]
    table = [[0.0] * boats for _ in range(boats)]
    for i in range(boats):
        for j in range(i + 1):
            table[i][j] = table[j][i] = sum(a * b for a, b in zip(off[i], off[j])) / (days - 1)
    return table

def solve(table, right):
    # Gauss: clear the column below each corner, then walk back up.
    n = len(table)
    rows = [table[i] + [right[i]] for i in range(n)]
    for i in range(n):
        best = max(range(i, n), key=lambda k: abs(rows[k][i]))
        rows[i], rows[best] = rows[best], rows[i]
        for k in range(i + 1, n):
            f = rows[k][i] / rows[i][i]
            rows[k] = [a - f * b for a, b in zip(rows[k], rows[i])]
    x = [0.0] * n
    for i in range(n - 1, -1, -1):
        x[i] = (rows[i][n] - sum(rows[i][j] * x[j] for j in range(i + 1, n))) / rows[i][i]
    return x

def split(record):
    table = together(record)
    boats = len(table)
    # A short record exaggerates. Believe the shake of a boat, but only a part of each tie.
    believe = 0.7
    for i in range(boats):
        for j in range(boats):
            if i != j:
                table[i][j] *= believe
    share = solve(table, [1.0] * boats)
    total = sum(share)
    return [s / total for s in share]
