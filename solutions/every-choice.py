known = {}


def rest(left, here):
    # The fewest steps to wind the clocks in `left` and come home, and the next house.
    if not left:
        return STEPS[here][0], None
    if (left, here) not in known:
        ways = []
        for house in range(1, 12):
            if left >> house & 1:
                ways.append((STEPS[here][house] + rest(left ^ 1 << house, house)[0], house))
        known[left, here] = min(ways)
    return known[left, here]


while is_open():
    wait()
    round = take()
    left = sum(1 << house for house in round.houses)
    here = 0
    order = []
    while left:
        here = rest(left, here)[1]
        order.append(here)
        left ^= 1 << here
    answer(round, order)
