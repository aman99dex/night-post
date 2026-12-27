# Remembers the best way for each set of houses, and forgets that it matters where the way ends.
best = {0: (0, 0, [])}


def way(houses):
    if houses not in best:
        ways = []
        for house in range(1, 12):
            if houses >> house & 1:
                steps, last, order = way(houses ^ 1 << house)
                ways.append((steps + STEPS[last][house], house, order + [house]))
        best[houses] = min(ways)
    return best[houses]


while is_open():
    wait()
    round = take()
    houses = sum(1 << house for house in round.houses)
    ends = []
    for house in round.houses:
        steps, last, order = way(houses ^ 1 << house)
        ends.append((steps + STEPS[last][house] + STEPS[house][0], order + [house]))
    answer(round, min(ends)[1])
