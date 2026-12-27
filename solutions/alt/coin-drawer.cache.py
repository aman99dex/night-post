# Top down with a cache.
from functools import cache

@cache
def best(gate, left):
    if left == 0:
        return (0, 0)
    options = []
    for c in drawer(gate, left):
        rest = best(gate, left - c)
        if rest:
            options.append((rest[0] + 1, c))
    return min(options, default=None)

while is_open():
    wait()
    traveller = take()
    gate, left, coins = traveller.gate, traveller.toll, []
    if best(gate, left) is None:
        turn_back(traveller)
        continue
    while left:
        c = best(gate, left)[1]
        coins.append(c)
        left -= c
    pay(traveller, coins)
