# Puts each house into the way where it costs least.
while is_open():
    wait()
    round = take()
    order = []
    for house in round.houses:
        places = []
        for i in range(len(order) + 1):
            a = order[i - 1] if i else 0
            b = order[i] if i < len(order) else 0
            places.append((STEPS[a][house] + STEPS[house][b] - STEPS[a][b], i))
        order.insert(min(places)[1], house)
    answer(round, order)
