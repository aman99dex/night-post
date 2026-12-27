# Nearest house first, and then changes the order as long as that helps.
def steps(order):
    total, here = 0, 0
    for house in order:
        total += STEPS[here][house]
        here = house
    return total + STEPS[here][0]


def nearest(left):
    order, here = [], 0
    while left:
        here = min(left, key=lambda house: STEPS[here][house])
        left.remove(here)
        order.append(here)
    return order


while is_open():
    wait()
    round = take()
    order = nearest(list(round.houses))
    best = steps(order)
    better = True
    while better:
        better = False
        for i in range(len(order)):
            for j in range(i + 1, len(order)):
                other = order[:]
                other[i], other[j] = other[j], other[i]
                if steps(other) < best:
                    order, best, better = other, steps(other), True
    answer(round, order)
