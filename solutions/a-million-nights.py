import random

def luck():
    return tuple(random.random() for _ in range(8))

def try_once(bet):
    # One result, and a second number that explains a part of it.
    mine = luck()
    if bet.cousin is not None:
        return bet.play(mine), bet.cousin(mine)
    other = tuple(1 - x for x in mine)
    return (bet.play(mine) + bet.play(other)) / 2, 0.0

def guess(bet):
    n = 0
    y = x = yy = xx = xy = 0.0
    while True:
        a, b = try_once(bet)
        n += 1
        y += a
        x += b
        yy += a * a
        xx += b * b
        xy += a * b
        if n >= 20 and n % 5 == 0:
            var_x = xx / n - (x / n) ** 2
            both = xy / n - (x / n) * (y / n)
            pull = both / var_x if var_x > 1e-9 else 0.0
            left = max(0.0, yy / n - (y / n) ** 2 - pull * both)
            if 2.8 * (left / (n - 2)) ** 0.5 < bet.within:
                known = bet.cousin_average or 0.0
                return y / n - pull * (x / n - known)

while is_open():
    wait()
    bet = take()
    answer(bet, guess(bet))
