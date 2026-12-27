# Same luck for both, but takes the plain difference, as if the cousin paid in the same coins. Opposites for the rest.
import random

while is_open():
    wait()
    bet = take()
    total = 0
    n = 300
    for _ in range(n):
        u = [random.random() for _ in range(8)]
        if bet.cousin:
            total += bet.play(u) - bet.cousin(u) + bet.cousin_average
        else:
            total += (bet.play(u) + bet.play([1 - x for x in u])) / 2
    answer(bet, total / n)
