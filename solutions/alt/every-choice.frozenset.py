# The set of waiting houses as a sorted tuple, with @cache.
from functools import cache


@cache
def rest(left, here):
    if not left:
        return STEPS[here][0], ()
    ways = []
    for house in left:
        steps, order = rest(tuple(h for h in left if h != house), house)
        ways.append((STEPS[here][house] + steps, (house, *order)))
    return min(ways)


while is_open():
    wait()
    round = take()
    answer(round, list(rest(tuple(sorted(round.houses)), 0)[1]))
