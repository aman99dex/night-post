# Signs for the load that is there in most hours of the week.
own = [0] * HOUSES
while is_open():
    now = hour()
    if now.number % 168 == 0:
        for h in range(HOUSES):
            week = sorted(forecast(h))
            own[h] = week[len(week) * 4 // 10] // HOLDS if len(week) == 168 else 0
            sign(h, own[h])
    for h in range(HOUSES):
        rest = now.asks[h] - own[h] * HOLDS
        n = 0
        while rest > HOLDS / 3:
            n += 1
            rest -= HOLDS
        rent(h, n)
    needed = -(-now.pile // HANDS)
    if needed + 3 < now.hours_left:
        borrow(min(HANDS, now.pile))
    else:
        rent(PILE, min(HANDS, now.pile))
