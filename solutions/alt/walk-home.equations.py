# One way for everybody: one equation for each door, solved from the bottom up.
def home_first(g):
    n, p = g.home, g.lean
    if g.stride == 'any':
        return g.at / n
    if g.inn is None:
        # each door in terms of the next one: h[i] = c * h[i + 1]
        c = 0
        value = 1
        for i in range(1, n):
            c = p / (1 - (1 - p) * c)
            if i >= g.at:
                value *= c
        return value
    rows = []
    for i in range(n + 1):
        row = [0] * (n + 2)
        row[i] = 1
        if i == n:
            row[n + 1] = 1
        elif i > 0:
            stay = 1 - g.thirst if i == g.inn else 1
            row[i + 1] -= p * stay
            row[i - 1] -= (1 - p) * stay
            if i == g.inn:
                row[g.back] -= g.thirst
        rows.append(row)
    for c in range(n + 1):
        k = max(range(c, n + 1), key=lambda i: abs(rows[i][c]))
        rows[c], rows[k] = rows[k], rows[c]
        for i in range(n + 1):
            if i != c and rows[i][c]:
                f = rows[i][c] / rows[c][c]
                rows[i] = [x - f * y for x, y in zip(rows[i], rows[c])]
    return rows[g.at][n + 1] / rows[g.at][g.at]

while is_open():
    evening = next_evening()
    order = sorted(evening.guests, key=home_first)
    for g in order[:evening.lamps]:
        give_lamp(g)
    open_door(evening)
