# A small first round to measure, then one round of the size that is needed.
import math, random

def pair(bet):
    u = [random.random() for _ in range(8)]
    if bet.cousin:
        return bet.play(u), bet.cousin(u)
    return (bet.play(u) + bet.play([1 - x for x in u])) / 2, 0

def fit(rows):
    n = len(rows)
    my = sum(r[0] for r in rows) / n
    mx = sum(r[1] for r in rows) / n
    cov = sum((r[0] - my) * (r[1] - mx) for r in rows)
    var = sum((r[1] - mx) ** 2 for r in rows)
    beta = cov / var if var else 0
    rest = sum((r[0] - my - beta * (r[1] - mx)) ** 2 for r in rows) / (n - 2)
    return my, mx, beta, math.sqrt(rest)

while is_open():
    wait()
    bet = take()
    rows = [pair(bet) for _ in range(40)]
    sd = fit(rows)[3]
    need = math.ceil((3 * sd / bet.within) ** 2)
    rows += [pair(bet) for _ in range(max(0, need - 40))]
    my, mx, beta, _ = fit(rows)
    answer(bet, my - beta * (mx - (bet.cousin_average or 0)))
