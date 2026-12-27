from math import ceil

def by_the_hour(asks):
    # the cheapest way to serve this many asks for one hour without a contract
    full = asks // HOLDS
    rest = asks % HOLDS
    return full + (1 if rest * 0.3 > 100 else 0)

def contracts(week):
    # a signed balloon must save more than it costs over the whole week
    n = 0
    while True:
        saved = 0
        for asks in week:
            its_share = max(0, min(HOLDS, asks - n * HOLDS))
            saved += min(100, its_share * 0.3)
        if saved <= 50 * 168:
            return n
        n += 1

signed = [0] * HOUSES
while is_open():
    now = hour()
    if now.number == 0:
        first = [contracts(forecast(h)) for h in range(HOUSES)]
    if now.number % 168 == 0:
        for h in range(HOUSES):         # what was right in the first week
            signed[h] = first[h]
            sign(h, signed[h])
    for h, asks in enumerate(now.asks):
        rent(h, by_the_hour(max(0, asks - signed[h] * HOLDS)))
    if now.pile:
        # borrowed balloons, as long as there is time to do it again
        if now.pile <= (now.hours_left - 2) * HANDS:
            borrow(min(HANDS, now.pile))
        else:
            rent(PILE, min(HANDS, now.pile))
