# Cousins done well. Games without a cousin are simply played.
import random

while is_open():
    wait()
    bet = take()
    ys, xs = [], []
    for _ in range(330):
        u = [random.random() for _ in range(8)]
        ys.append(bet.play(u))
        xs.append(bet.cousin(u) if bet.cousin else 0)
    n = len(ys)
    my, mx = sum(ys) / n, sum(xs) / n
    var = sum((x - mx) ** 2 for x in xs)
    beta = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / var if var else 0
    answer(bet, my - beta * (mx - (bet.cousin_average or 0)))
