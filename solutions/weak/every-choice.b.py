# Tries every order.
from itertools import permutations


def steps(order):
    total, here = 0, 0
    for house in order:
        total += STEPS[here][house]
        here = house
    return total + STEPS[here][0]


while is_open():
    wait()
    round = take()
    answer(round, min(permutations(round.houses), key=steps))
